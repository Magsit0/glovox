"""Daily read-only Club dimensions, with atomic publication through a run manifest."""
import hashlib
import json
import logging
import os
import uuid
from datetime import datetime, timezone
import functions_framework
import psycopg
from psycopg.rows import dict_row
from google.cloud import bigquery

PROJECT = "root-emissary-313321"
DATASET = "club_core"
TABLES = ("members", "referral_codes", "events")


class ValidationError(ValueError):
    """Only static, non-sensitive reason codes may cross the HTTP/log boundary."""


class StageError(Exception):
    def __init__(self, stage, reason):
        self.stage, self.reason = stage, reason
        super().__init__(reason)


def stage_call(stage, operation):
    try:
        return operation()
    except ValidationError as error:
        raise StageError(stage, str(error)) from None
    except Exception as error:
        if stage == 'publish':
            # Match only our own static ASSERT labels; never emit driver messages.
            labels = {'Concurrent publication; retry': 'concurrent_publication',
                      **{f'{table} count mismatch': f'publication_count_mismatch_{table}' for table in TABLES}}
            for detail in getattr(error, 'errors', None) or []:
                message = detail.get('message', '') if isinstance(detail, dict) else ''
                for label, reason in labels.items():
                    if isinstance(message, str) and label in message:
                        raise StageError(stage, reason) from None
        raise StageError(stage, 'upstream_failure') from None


def source_json(value):
    if isinstance(value, datetime):
        # Prisma timestamp-without-time-zone columns contain UTC instants.
        return value.replace(tzinfo=timezone.utc).isoformat() if value.tzinfo is None else value.astimezone(timezone.utc).isoformat()
    raise TypeError('Unsupported source value')


def normalize(code):
    if not isinstance(code, str):
        raise ValidationError('invalid_referral_code')
    return code.strip().upper()


def validate(data, previous):
    for table in TABLES:
        rows = data[table]
        if not rows or len({r['id'] for r in rows}) != len(rows):
            raise ValidationError(f"empty_or_duplicate_{table}")
        if len(rows) < len(previous[table]) * .95:
            raise ValidationError(f"count_drop_{table}")
    member_ids = {r['id'] for r in data['members']}
    if any(c['member_id'] not in member_ids for c in data['referral_codes']):
        raise ValidationError("unknown_code_owner")
    if len({r['external_id'] for r in data['events']}) != len(data['events']):
        raise ValidationError("duplicate_external_event")
    if any(m['id'] not in member_ids for m in previous['members']):
        raise ValidationError("hard_deleted_member")


def extract(previous):
    with psycopg.connect(os.environ['CLUB_DATABASE_URL'], row_factory=dict_row,
                          connect_timeout=15) as conn:
        conn.execute('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')
        # Neon pooled connections reject statement_timeout in startup options.
        conn.execute('SET LOCAL statement_timeout = 60000')
        members = conn.execute('''SELECT id, "legacyId" AS legacy_id, name, surname, instagram,
          country AS country_raw, COALESCE(country,'CL') AS country,
          "createdAt" AS created_at, "updatedAt" AS source_updated_at,
          "profileCompletedAt" AS profile_completed_at, "deletedAt" AS deleted_at,
          "referralCode" AS referral_code FROM "User"''').fetchall()
        events = conn.execute('''SELECT id, "externalId" AS external_id, slug, name,
          country AS country_raw, country, date AS event_date,
          "createdAt" AS created_at, active, "cancelledAt" AS cancelled_at FROM "Event"''').fetchall()
        flags = {row['id']: row for row in conn.execute(
            'SELECT id, synthetic, excluded_from_membership FROM public.club_reporting_member_flags'
        ).fetchall()}
        if set(flags) != {row['id'] for row in members}:
            raise ValidationError('incomplete_member_flags')
        for member in members:
            member.update(flags[member['id']])
    aliases = {}
    def add(code, member_id, kind):
        key = normalize(code)
        if not key:
            raise ValidationError('empty_referral_code')
        if key in aliases and aliases[key]['member_id'] != member_id:
            raise ValidationError('alias_ownership_conflict')
        if key not in aliases:
            aliases[key] = dict(id=key, code=code, normalized_code=key, member_id=member_id, kind=kind,
                                source_created_at=None, event_id=None, active=None)
    for m in members:
        add(m.pop('referral_code'), m['id'], 'current')
        if m['legacy_id'] is not None:
            add(f"FF{m['legacy_id']}", m['id'], 'legacy')
        m['status'] = 'deleted' if m['deleted_at'] else 'current'
    for c in previous['referral_codes']:
        add(c['code'], c['member_id'], c['kind'])
    data = dict(members=members, referral_codes=list(aliases.values()), events=events)
    validate(data, previous)
    return data


def previous_snapshot(client):
    prior = list(client.query(f'SELECT run_id,counts FROM `{PROJECT}.{DATASET}._runs` ORDER BY extracted_at DESC LIMIT 1').result())
    prior_id = prior[0].run_id if prior else None
    if not prior:
        return None, {table: [] for table in TABLES}, {table: {} for table in TABLES}
    try:
        counts = json.loads(prior[0].counts)
        if any(type(counts.get(table)) is not int or counts[table] < 1 for table in TABLES):
            raise ValueError()
    except (ValueError, TypeError, AttributeError):
        raise ValidationError('invalid_previous_manifest') from None
    previous = {}
    hashes = {}
    for table in TABLES:
        rows = list(client.query(f'SELECT id,payload,source_hash,changed_at FROM `{PROJECT}.{DATASET}._{table}` WHERE run_id=@run',
                    job_config=bigquery.QueryJobConfig(query_parameters=[bigquery.ScalarQueryParameter('run','STRING',prior_id or '')])).result())
        if len(rows) != counts[table] or len({r.id for r in rows}) != counts[table]:
            raise ValidationError(f'incomplete_previous_{table}')
        try:
            previous[table] = [json.loads(r.payload) for r in rows]
            for row, payload in zip(rows, previous[table]):
                if (not isinstance(payload, dict) or payload.get('id') != row.id
                        or not isinstance(row.source_hash, str) or not row.source_hash
                        or not isinstance(row.changed_at, datetime)):
                    raise ValueError()
                if table == 'referral_codes' and (
                        not isinstance(payload.get('code'), str) or not payload['code'].strip()
                        or not isinstance(payload.get('member_id'), str) or not payload['member_id']
                        or payload.get('kind') not in ('current', 'legacy')):
                    raise ValueError()
        except (ValueError, TypeError):
            raise ValidationError(f'corrupt_previous_{table}') from None
        hashes[table] = {r.id: (r.source_hash, r.changed_at) for r in rows}
    return prior_id, previous, hashes


def retention_sql():
    # Keep at least 14 successful versions and a 36-hour reader/in-flight grace.
    # The same lock serializes cleanup with publication; conflicts safely abort.
    deletes = '\n'.join(f'''DELETE FROM `{PROJECT}.{DATASET}._{table}`
      WHERE loaded_at < TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 36 HOUR)
      AND run_id NOT IN UNNEST(keep_runs);''' for table in TABLES)
    return f'''DECLARE keep_runs ARRAY<STRING>;
      BEGIN TRANSACTION;
      UPDATE `{PROJECT}.{DATASET}._lock` SET revision=revision+1 WHERE TRUE;
      SET keep_runs = ARRAY(SELECT run_id FROM (
        SELECT run_id,extracted_at,ROW_NUMBER() OVER(ORDER BY extracted_at DESC) AS publication_number
        FROM `{PROJECT}.{DATASET}._runs`)
        WHERE publication_number <= 14
        OR extracted_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 36 HOUR));
      {deletes}
      DELETE FROM `{PROJECT}.{DATASET}._runs` WHERE run_id NOT IN UNNEST(keep_runs);
      COMMIT TRANSACTION;'''


def publish(client, data, hashes, prior_id, started, run_id):
    schema = [bigquery.SchemaField(n,t) for n,t in [('run_id','STRING'),('id','STRING'),('payload','STRING'),('source_hash','STRING'),('loaded_at','TIMESTAMP'),('changed_at','TIMESTAMP')]]
    for table, rows in data.items():
        loaded = []
        for row in rows:
            payload = json.dumps(row, default=source_json, sort_keys=True, ensure_ascii=False)
            digest = hashlib.sha256(payload.encode()).hexdigest()
            old_hash, changed = hashes[table].get(row['id'], (None,started))
            loaded.append(dict(run_id=run_id,id=row['id'],payload=payload,source_hash=digest,
                               loaded_at=started.isoformat(),changed_at=(changed if old_hash==digest else started).isoformat()))
        client.load_table_from_json(loaded, f'{PROJECT}.{DATASET}._{table}',
            job_id=f'club_{run_id.replace("-", "")}_{table}',
            job_config=bigquery.LoadJobConfig(schema=schema,write_disposition='WRITE_APPEND'),location='US').result()
    counts = {k:len(v) for k,v in data.items()}
    params = [bigquery.ScalarQueryParameter('run','STRING',run_id),bigquery.ScalarQueryParameter('at','TIMESTAMP',started),bigquery.ScalarQueryParameter('counts','STRING',json.dumps(counts)),bigquery.ScalarQueryParameter('previous','STRING',prior_id or '')]
    assertions = '\n'.join(f"ASSERT (SELECT COUNT(*)={counts[t]} AND COUNT(DISTINCT id)={counts[t]} FROM `{PROJECT}.{DATASET}._{t}` WHERE run_id=@run) AS '{t} count mismatch';" for t in TABLES)
    client.query(f'''BEGIN TRANSACTION;
      UPDATE `{PROJECT}.{DATASET}._lock` SET revision=revision+1 WHERE TRUE;
      ASSERT COALESCE((SELECT run_id FROM `{PROJECT}.{DATASET}._runs` ORDER BY extracted_at DESC LIMIT 1),'')=@previous AS 'Concurrent publication; retry';
      {assertions}
      INSERT INTO `{PROJECT}.{DATASET}._runs` (run_id,extracted_at,published_at,counts)
      VALUES (@run,@at,CURRENT_TIMESTAMP(),@counts);
      COMMIT TRANSACTION;''',job_config=bigquery.QueryJobConfig(query_parameters=params)).result()
    logging.info(json.dumps(dict(status='published',run_id=run_id,counts=counts)))
    return dict(status='published',run_id=run_id,counts=counts)


def run():
    client = stage_call('client', lambda: bigquery.Client(project=PROJECT))
    prior_id, previous, hashes = stage_call('previous_snapshot', lambda: previous_snapshot(client))
    started = datetime.now(timezone.utc)
    data = stage_call('extract', lambda: extract(previous))
    run_id = str(uuid.uuid4())
    result = stage_call('publish', lambda: publish(client, data, hashes, prior_id, started, run_id))
    try:
        stage_call('retention', lambda: client.query(retention_sql(), location='US').result())
        result['retention'] = 'completed'
    except StageError as error:
        # Publication already succeeded. Retrying the whole HTTP job would create
        # another snapshot; report the cleanup failure separately for operators.
        logging.error(json.dumps(dict(status='retention_failed', stage=error.stage, reason=error.reason)))
        result['retention'] = 'failed'
    return result


@functions_framework.http
def main(request):
    if request.method != 'POST':
        return ('POST required',405)
    try:
        return (run(),200)
    except StageError as error:
        diagnostic = dict(status='failed', stage=error.stage, reason=error.reason)
        logging.error(json.dumps(diagnostic))
        return (diagnostic,500)
    except Exception:
        logging.error(json.dumps(dict(status='failed',stage='request',reason='unexpected_failure')))
        return ({'status':'failed','reason':'unexpected_failure'},500)

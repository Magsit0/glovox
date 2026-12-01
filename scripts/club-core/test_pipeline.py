"""Synthetic boundary tests. Never connect to Neon or BigQuery."""
import copy
import hashlib
import json
import os
import unittest
from datetime import datetime, timezone, timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
import main as pipeline


def data_fixture():
    return dict(members=[dict(id='m1', legacy_id=1, referral_code=' ffOpaque ', deleted_at=None,
                             created_at=datetime(2026, 11, 1, 2), source_updated_at=datetime(2026, 11, 1, 2))],
                referral_codes=[dict(id='FF1', code='FF1', member_id='m1', kind='legacy')],
                events=[dict(id='e1', external_id='E1')])


def empty():
    return {table: [] for table in pipeline.TABLES}


class ExtractTests(unittest.TestCase):
    def extract(self, data, flags=None, previous=None):
        conn = MagicMock()
        def execute(sql):
            result = MagicMock()
            if 'FROM "User"' in sql: result.fetchall.return_value = copy.deepcopy(data['members'])
            elif 'FROM "Event"' in sql: result.fetchall.return_value = copy.deepcopy(data['events'])
            elif 'club_reporting_member_flags' in sql:
                result.fetchall.return_value = flags if flags is not None else [dict(id=m['id'], synthetic=False, excluded_from_membership=False) for m in data['members']]
            return result
        conn.execute.side_effect = execute
        connector = MagicMock(); connector.return_value.__enter__.return_value = conn
        with patch.dict(os.environ, {'CLUB_DATABASE_URL': 'synthetic-unused'}), patch.object(pipeline.psycopg, 'connect', connector):
            result = pipeline.extract(previous or empty())
        return result, [call.args[0] for call in conn.execute.call_args_list]

    def test_read_only_snapshot_retains_old_aliases(self):
        previous = empty(); previous['referral_codes'] = [dict(code='FFOLD', member_id='m1', kind='current')]
        result, sql = self.extract(data_fixture(), previous=previous)
        self.assertIn('REPEATABLE READ READ ONLY', sql[0])
        self.assertIn('SET LOCAL statement_timeout', sql[1])
        self.assertEqual({c['id'] for c in result['referral_codes']}, {'FFOPAQUE', 'FF1', 'FFOLD'})
        self.assertNotIn('referral_code', result['members'][0])
        self.assertFalse(result['members'][0]['synthetic'])

    def test_missing_flags_and_changed_alias_owner_fail(self):
        with self.assertRaisesRegex(pipeline.ValidationError, 'incomplete_member_flags'):
            self.extract(data_fixture(), flags=[])
        data = data_fixture(); data['members'].append(dict(data['members'][0], id='m2', legacy_id=2))
        with self.assertRaisesRegex(pipeline.ValidationError, 'alias_ownership_conflict'):
            self.extract(data)
        previous = empty(); previous['referral_codes'] = [dict(code='FFOPAQUE', member_id='m2', kind='current')]
        with self.assertRaisesRegex(pipeline.ValidationError, 'alias_ownership_conflict'):
            self.extract(data_fixture(), previous=previous)

    def test_count_drop_duplicate_event_and_empty_alias(self):
        data = data_fixture(); previous = empty(); previous['events'] = [dict(id=str(i)) for i in range(20)]
        with self.assertRaisesRegex(pipeline.ValidationError, 'count_drop_events'): pipeline.validate(data, previous)
        data['events'].append(dict(id='e2', external_id='E1'))
        with self.assertRaisesRegex(pipeline.ValidationError, 'duplicate_external_event'): pipeline.validate(data, empty())
        data = data_fixture(); data['members'][0]['referral_code'] = ' '
        with self.assertRaisesRegex(pipeline.ValidationError, 'empty_referral_code'): self.extract(data)

    def test_explicit_utc_serialization(self):
        self.assertEqual(pipeline.source_json(datetime(2026, 11, 1, 2)), '2026-11-01T02:00:00+00:00')
        self.assertEqual(pipeline.source_json(datetime(2026, 11, 1, 2, tzinfo=timezone(timedelta(hours=-3)))), '2026-11-01T05:00:00+00:00')
        with self.assertRaises(TypeError): pipeline.source_json(object())


class PublicationTests(unittest.TestCase):
    def client(self, fail_load=None, concurrent=False, cleanup_fail=False):
        client = MagicMock(); loaded = []; completed = []; queries = []; state = {'published': False}
        def load(rows, table, **kwargs):
            loaded.append((rows, table, kwargs))
            job = MagicMock()
            def finish():
                if fail_load and table.endswith('_' + fail_load): raise RuntimeError('private database details')
                completed.append(table)
            job.result.side_effect = finish
            return job
        def query(sql, **kwargs):
            queries.append((sql, kwargs)); job = MagicMock()
            def finish():
                if 'INSERT INTO' in sql:
                    self.assertEqual(len(completed), 3)
                    self.assertIn('UPDATE', sql); self.assertIn('=@previous', sql)
                    self.assertEqual(sql.count('COUNT(DISTINCT id)'), 3)
                    if concurrent: raise RuntimeError('concurrent publication')
                    state['published'] = True
                elif 'DELETE FROM' in sql:
                    self.assertTrue(state['published'])
                    if cleanup_fail: raise RuntimeError('private cleanup details')
                return []
            job.result.side_effect = finish
            return job
        client.load_table_from_json.side_effect = load; client.query.side_effect = query
        return client, loaded, queries, state

    def run_pipeline(self, client):
        with patch.object(pipeline.bigquery, 'Client', return_value=client), patch.object(pipeline, 'previous_snapshot', return_value=('old-run', empty(), {t: {} for t in pipeline.TABLES})), patch.object(pipeline, 'extract', return_value=data_fixture()):
            return pipeline.run()

    def test_manifest_after_all_loads_and_retention_after_publication(self):
        client, loaded, queries, state = self.client()
        result = self.run_pipeline(client)
        self.assertEqual(result['retention'], 'completed'); self.assertTrue(state['published'])
        self.assertEqual(len(loaded), 3); self.assertEqual(len(queries), 2)
        self.assertTrue(json.loads(loaded[0][0][0]['payload'])['created_at'].endswith('+00:00'))
        self.assertTrue(all(call[2]['job_config'].write_disposition == 'WRITE_APPEND' for call in loaded))

    def test_failed_load_or_overlap_never_publishes_or_cleans(self):
        for options in [dict(fail_load='referral_codes'), dict(concurrent=True)]:
            client, _, queries, state = self.client(**options)
            with self.assertRaises(pipeline.StageError) as caught: self.run_pipeline(client)
            self.assertEqual(caught.exception.stage, 'publish'); self.assertFalse(state['published'])
            self.assertFalse(any('DELETE FROM' in sql for sql, _ in queries))

    def test_cleanup_failure_keeps_success_and_logs_no_driver_payload(self):
        client, _, _, state = self.client(cleanup_fail=True)
        with self.assertLogs(level='ERROR') as logs: result = self.run_pipeline(client)
        self.assertTrue(state['published']); self.assertEqual(result['status'], 'published')
        self.assertEqual(result['retention'], 'failed'); self.assertNotIn('private cleanup', str(logs.output))
        self.assertIn('retention_failed', str(logs.output))

    def test_unchanged_hash_preserves_changed_at(self):
        data = data_fixture(); started = datetime(2026, 12, 1, tzinfo=timezone.utc); old = started - timedelta(days=1)
        hashes = {t: {} for t in pipeline.TABLES}
        for table, rows in data.items():
            for row in rows:
                digest = hashlib.sha256(json.dumps(row, default=pipeline.source_json, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
                hashes[table][row['id']] = (digest, old)
        client, loaded, _, _ = self.client()
        pipeline.publish(client, data, hashes, 'old', started, 'new')
        self.assertTrue(all(r['changed_at'] == old.isoformat() for rows, _, _ in loaded for r in rows))

    def test_http_safe_reason_and_no_get_mutation(self):
        with patch.object(pipeline, 'run') as run:
            self.assertEqual(pipeline.main(SimpleNamespace(method='GET'))[1], 405); run.assert_not_called()
            run.side_effect = pipeline.StageError('extract', 'hard_deleted_member')
            with self.assertLogs(level='ERROR'): body, status = pipeline.main(SimpleNamespace(method='POST'))
            self.assertEqual(status, 500); self.assertEqual(body['reason'], 'hard_deleted_member')

    def test_retention_preserves_recent_and_latest_and_removes_all_old_dimensions(self):
        sql = pipeline.retention_sql()
        self.assertIn('<= 14', sql); self.assertIn('INTERVAL 36 HOUR', sql)
        self.assertIn('BEGIN TRANSACTION', sql); self.assertIn('._lock', sql)
        self.assertEqual(sql.count('DELETE FROM'), 4)
        self.assertEqual(sql.count('run_id NOT IN UNNEST(keep_runs)'), 4)


class PreviousManifestTests(unittest.TestCase):
    def client(self, counts, rows):
        client = MagicMock()
        def query(sql, **kwargs):
            result = MagicMock()
            result.result.return_value = [SimpleNamespace(run_id='published', counts=counts)] if 'SELECT run_id,counts' in sql else rows
            return result
        client.query.side_effect = query
        return client

    def test_missing_and_duplicate_baseline_rows_fail(self):
        counts = json.dumps({t: 2 for t in pipeline.TABLES})
        row = SimpleNamespace(id='same', payload='{}', source_hash='hash', changed_at=datetime.now(timezone.utc))
        for rows in [[], [row], [row, row]]:
            with self.assertRaisesRegex(pipeline.ValidationError, 'incomplete_previous_members'):
                pipeline.previous_snapshot(self.client(counts, rows))

    def test_invalid_baseline_manifest_fails(self):
        for counts in ['{}', 'not-json', 'null', '[]']:
            with self.assertRaisesRegex(pipeline.ValidationError, 'invalid_previous_manifest'):
                pipeline.previous_snapshot(self.client(counts, []))

    def test_valid_manifest_pins_all_baseline_reads(self):
        row = SimpleNamespace(id='id', payload='{"id":"id","code":"id","member_id":"m1","kind":"current"}', source_hash='hash', changed_at=datetime.now(timezone.utc))
        client = self.client(json.dumps({t: 1 for t in pipeline.TABLES}), [row])
        run, previous, hashes = pipeline.previous_snapshot(client)
        self.assertEqual(run, 'published'); self.assertEqual(len(previous['members']), 1)
        self.assertEqual(hashes['members']['id'][0], 'hash')
        for call in client.query.call_args_list[1:]:
            self.assertEqual(call.kwargs['job_config'].query_parameters[0].value, 'published')

    def test_first_run_needs_no_baseline_reads(self):
        client = MagicMock(); client.query.return_value.result.return_value = []
        run, previous, hashes = pipeline.previous_snapshot(client)
        self.assertIsNone(run); self.assertEqual(previous, empty()); self.assertEqual(client.query.call_count, 1)
        self.assertEqual(hashes, {t: {} for t in pipeline.TABLES})

    def test_invalid_code_is_classified_without_exposing_payload(self):
        with self.assertRaisesRegex(pipeline.ValidationError, 'invalid_referral_code'): pipeline.normalize(None)

    def test_publication_assertions_have_static_diagnostics(self):
        for label, code in [('Concurrent publication; retry', 'concurrent_publication'), ('members count mismatch', 'publication_count_mismatch_members')]:
            error = RuntimeError('secret source details')
            error.errors = [{'message': 'Query error: ' + label + ' at [4:1]'}]
            with self.assertRaises(pipeline.StageError) as caught:
                pipeline.stage_call('publish', MagicMock(side_effect=error))
            self.assertEqual(caught.exception.reason, code)
            self.assertNotIn('secret', str(caught.exception))

    def test_corrupt_payload_and_mismatched_id_have_a_static_reason(self):
        for payload in [None, 'not-json', 'null', '[]', '{"id":"different"}']:
            row = SimpleNamespace(id='id', payload=payload, source_hash='hash', changed_at=datetime.now(timezone.utc))
            with self.assertRaisesRegex(pipeline.ValidationError, 'corrupt_previous_members'):
                pipeline.previous_snapshot(self.client(json.dumps({t: 1 for t in pipeline.TABLES}), [row]))

    def test_incomplete_alias_payload_fails_at_previous_snapshot(self):
        valid = dict(id='id', code='id', member_id='m1', kind='current')
        invalid = [dict(id='id')]
        for key, value in [('code', None), ('code', 1), ('code', ' '), ('member_id', None),
                           ('member_id', ''), ('kind', None), ('kind', 'retired')]:
            invalid.append(dict(valid, **{key: value}))
        for payload in invalid:
            row = SimpleNamespace(id='id', payload=json.dumps(payload), source_hash='hash', changed_at=datetime.now(timezone.utc))
            with self.assertRaises(pipeline.StageError) as caught:
                pipeline.stage_call('previous_snapshot', lambda: pipeline.previous_snapshot(
                    self.client(json.dumps({t: 1 for t in pipeline.TABLES}), [row])))
            self.assertEqual(caught.exception.stage, 'previous_snapshot')
            self.assertEqual(caught.exception.reason, 'corrupt_previous_referral_codes')

    def test_missing_hash_or_timestamp_is_baseline_corruption(self):
        for field, value in [('source_hash', None), ('source_hash', ''), ('changed_at', None), ('changed_at', 'not-a-timestamp')]:
            row = SimpleNamespace(id='id', payload='{"id":"id"}', source_hash='hash', changed_at=datetime.now(timezone.utc))
            setattr(row, field, value)
            with self.assertRaisesRegex(pipeline.ValidationError, 'corrupt_previous_members'):
                pipeline.previous_snapshot(self.client(json.dumps({t: 1 for t in pipeline.TABLES}), [row]))

if __name__ == '__main__': unittest.main()

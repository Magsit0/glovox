import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import postgres from 'postgres';
import { BigQuery } from '@google-cloud/bigquery';
import { PROJECT, DATASET, VERSION, id, timestamp, postgresUtcTypes, buildIndexes, normalizePayment, scanWindow, summarize, linkKey } from './core.mjs';
import { applyRecovery, paymentKey, reviewSnapshot, reviewHashSql } from './recovery.mjs';

const cloudRuntime = process.env.DONATION_RUNTIME === 'cloud';
const root = cloudRuntime ? '/tmp/donation-pipeline' : fileURLToPath(new URL('../../', import.meta.url));
const stageDataset = cloudRuntime ? 'donation_ingestion' : DATASET;
const args = process.argv.slice(2);
const command = args[0];
const option = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
const log = (stage, details = {}) => console.log(JSON.stringify({ at: new Date().toISOString(), stage, ...details }));
const hash = value => createHash('sha256').update(value).digest('hex');
const fields = (spec) => Object.entries(spec).map(([name, type]) => ({ name, type: type.replace('[]', ''), mode: type.endsWith('[]') ? 'REPEATED' : 'NULLABLE' }));

const paymentSchema = fields({
  collector_id: 'STRING', payment_id: 'STRING', donation_type: 'STRING', source_app: 'STRING', reference_kind: 'STRING',
  external_reference: 'STRING', entity_type: 'STRING', entity_id: 'STRING', donation_subtype: 'STRING', status: 'STRING',
  status_detail: 'STRING', live_mode: 'BOOLEAN', currency: 'STRING', gross_amount: 'NUMERIC', refunded_amount: 'NUMERIC',
  fee_amount: 'NUMERIC', provider_net_amount: 'NUMERIC', created_at: 'TIMESTAMP', approved_at: 'TIMESTAMP', provider_updated_at: 'TIMESTAMP',
  event_external_id: 'STRING', event_name: 'STRING', event_date: 'TIMESTAMP', mapping_status: 'STRING', mapping_reason: 'STRING',
  catalog_status: 'STRING', mapping_evidence: 'STRING', provider_financial_details: 'STRING', first_observed_at: 'TIMESTAMP',
  last_observed_at: 'TIMESTAMP', run_id: 'STRING',
});
const linkSchema = fields({ source_app: 'STRING', entity_type: 'STRING', entity_id: 'STRING', source_event_id: 'STRING',
  event_external_id: 'STRING', event_name: 'STRING', event_date: 'TIMESTAMP', donation_type: 'STRING', payment_ids: 'STRING[]',
  source_created_at: 'TIMESTAMP', source_updated_at: 'TIMESTAMP', observed_at: 'TIMESTAMP', run_id: 'STRING' });
const issueSchema = fields({ run_id: 'STRING', payment_id: 'STRING', reason: 'STRING', http_status: 'INTEGER', source_links: 'STRING', observed_at: 'TIMESTAMP' });
const runSchema = fields({ run_id: 'STRING', schema_version: 'STRING', requested_start: 'TIMESTAMP', requested_end: 'TIMESTAMP',
  collected_at: 'TIMESTAMP', applied_at: 'TIMESTAMP', payment_count: 'INTEGER', link_count: 'INTEGER', fetch_issue_count: 'INTEGER',
  manifest_sha256: 'STRING', report: 'STRING' });
const configs = {
  donation_payments: { schema: paymentSchema, keys: ['collector_id', 'payment_id'] },
  donation_event_links: { schema: linkSchema, keys: ['source_app', 'entity_type', 'entity_id'] },
  donation_fetch_issues: { schema: issueSchema, keys: ['run_id', 'payment_id'] },
  donation_ingestion_runs: { schema: runSchema, keys: ['run_id'] },
};

async function env(file) { return dotenv.parse(await fs.readFile(path.resolve(root, file))); }
async function clients() {
  const app = cloudRuntime ? process.env : await env(option('env', '.env.local'));
  assert.equal(app.BIGQUERY_PROJECT_ID, PROJECT, 'Unexpected BigQuery project');
  const credentials = cloudRuntime ? undefined : JSON.parse(app.BIGQUERY_SYNC_SERVICE_ACCOUNT);
  return { app, bq: new BigQuery({ projectId: PROJECT, credentials }) };
}

async function withReadOnly(url, read) {
  const sql = postgres(url, { ssl: 'require', max: 1, types: postgresUtcTypes, connect_timeout: 20, idle_timeout: 1, onnotice: () => {} });
  try { return await sql.begin('isolation level repeatable read read only', async tx => {
    await tx`SET LOCAL statement_timeout = '60000'`;
    return read(tx);
  }); } finally { await sql.end({ timeout: 2 }); }
}

async function sourceSnapshot(ff, club, runId, observedAt) {
  const events = [];
  const links = [];
  const known = new Set();
  const addEvent = (source, row) => { events.push({ source_app: source, source_event_id: id(row.id), event_external_id: row.external_id,
    event_name: row.name, event_date: timestamp(row.event_date) }); };
  const addLink = (source, type, donationType, row, paymentIds) => {
    const event = events.find(e => e.source_app === source && e.source_event_id === id(row.event_id));
    assert(event, 'Source entity has no event');
    const ids = [...new Set(paymentIds.map(id).filter(Boolean))];
    ids.forEach(p => known.add(p));
    links.push({ ...event, entity_type: type, entity_id: id(row.id), donation_type: donationType, payment_ids: ids,
      source_created_at: timestamp(row.created_at), source_updated_at: timestamp(row.updated_at), observed_at: observedAt, run_id: runId });
  };
  await withReadOnly(ff.DATABASE_URL, async tx => {
    (cloudRuntime ? await tx`SELECT * FROM donation_reporting_events` : await tx`SELECT id,"externalId" external_id,name,"eventDate" event_date FROM "Event"`).forEach(e => addEvent('ff', e));
    const invitations = cloudRuntime ? await tx`SELECT * FROM donation_reporting_invitations` : await tx`SELECT id,"eventId" event_id,"createdAt" created_at,"updatedAt" updated_at,
      "voluntaryPaymentInfo"->>'id' voluntary_id,"mandatoryPaymentInfo"->>'id' mandatory_id FROM "Invitation"`;
    invitations.forEach(r => addLink('ff', 'invitation', 'courtesy', r, [r.voluntary_id, r.mandatory_id]));
    const yoga = cloudRuntime ? await tx`SELECT * FROM donation_reporting_yoga` : await tx`SELECT id,"eventId" event_id,"createdAt" created_at,"updatedAt" updated_at,"paymentInfo"->>'id' payment_id FROM "YogaInvitation"`;
    yoga.forEach(r => addLink('ff', 'yoga_registration', 'yoga', r, [r.payment_id]));
  });
  log('ff_snapshot', { events: events.length, links: links.length });
  await withReadOnly(club.DATABASE_URL, async tx => {
    (cloudRuntime ? await tx`SELECT * FROM donation_reporting_events` : await tx`SELECT id,"externalId" external_id,name,date event_date FROM "Event"`).forEach(e => addEvent('club', e));
    const yoga = cloudRuntime ? await tx`SELECT * FROM donation_reporting_yoga` : await tx`SELECT id,"eventId" event_id,"createdAt" created_at,"updatedAt" updated_at,"mpPaymentId" payment_id FROM "YogaRegistration"`;
    yoga.forEach(r => addLink('club', 'yoga_registration', 'yoga', r, [r.payment_id]));
    const invites = cloudRuntime ? await tx`SELECT * FROM donation_reporting_amigos` : await tx`SELECT id,"eventId" event_id,"createdAt" created_at,"updatedAt" updated_at,"mpPaymentId" payment_id FROM "AmigoInvite"`;
    invites.forEach(r => addLink('club', 'amigo_invite', 'courtesy', r, [r.payment_id]));
    const attempts = cloudRuntime ? await tx`SELECT * FROM donation_reporting_attempts` : await tx`SELECT a.id,i."eventId" event_id,a."createdAt" created_at,a."updatedAt" updated_at,a."mpPaymentId" payment_id
      FROM "AmigoDonationAttempt" a JOIN "AmigoInvite" i ON i.id=a."inviteId"`;
    attempts.forEach(r => addLink('club', 'amigo_attempt', 'courtesy', r, [r.payment_id]));
    const registry = cloudRuntime ? await tx`SELECT * FROM donation_reporting_registry` : await tx`SELECT "mpPaymentId" payment_id,"yogaRegistrationId" registration_id,"rawPayload"->>'external_reference' reference
      FROM "MercadoPagoPayment" WHERE kind::text='YOGA' OR "rawPayload"->>'external_reference' LIKE 'yoga:%' OR "rawPayload"->>'external_reference' LIKE 'amigo:%'`;
    const yogaLinks = new Map(links.filter(r => r.source_app === 'club' && r.entity_type === 'yoga_registration').map(r => [r.entity_id, r]));
    for (const r of registry) {
      known.add(r.payment_id);
      const link = yogaLinks.get(r.registration_id);
      if (link && !link.payment_ids.includes(r.payment_id)) link.payment_ids.push(r.payment_id);
    }
  });
  log('source_snapshots_complete', { events: events.length, links: links.length, known_payment_ids: known.size });
  return { events, links, known };
}

async function mpRequest(token, resource) {
  for (let attempt = 0; attempt < 6; attempt++) {
    let response;
    try { response = await fetch(`https://api.mercadopago.com${resource}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30000) }); }
    catch (error) { if (attempt === 5) throw new Error(`MP transport failed: ${error.name}`); }
    if (response && response.status !== 429 && response.status < 500) {
      if (response.status === 404) return { status: 404, body: null };
      assert(response.ok, `MP HTTP ${response.status}`);
      return { status: response.status, body: await response.json() };
    }
    if (attempt === 5) throw new Error(`MP retries exhausted, HTTP ${response?.status ?? 'unavailable'}`);
    await new Promise(resolve => setTimeout(resolve, Math.min(8000, 500 * 2 ** attempt)));
  }
}

async function writeJson(file, value) { await fs.writeFile(file, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 }); }
async function writeNdjson(file, rows) {
  const content = rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
  await fs.writeFile(file, content, { mode: 0o600 });
  return { count: rows.length, sha256: hash(content) };
}

export async function collect({ incremental = false } = {}) {
  const { app, bq } = await clients();
  const ff = cloudRuntime ? {DATABASE_URL:app.FF_DATABASE_URL,MERCADOPAGO_ACCESS_TOKEN:app.MERCADOPAGO_ACCESS_TOKEN} : await env(option('ff-env', '../ff/.env'));
  const club = cloudRuntime ? {DATABASE_URL:app.CLUB_DATABASE_URL,MERCADOPAGO_ACCESS_TOKEN:app.MERCADOPAGO_ACCESS_TOKEN} : await env(option('club-env', '../club-glovox-v1/apps/club/.env.local'));
  assert(app.MERCADOPAGO_ACCESS_TOKEN && app.MERCADOPAGO_ACCESS_TOKEN === ff.MERCADOPAGO_ACCESS_TOKEN && app.MERCADOPAGO_ACCESS_TOKEN === club.MERCADOPAGO_ACCESS_TOKEN,
    'This backfill requires the verified shared collector credential; separate collectors need separate runs/adapters');
  const token = app.MERCADOPAGO_ACCESS_TOKEN;
  const observedAt = timestamp(Date.now());
  const [hasRuns]=await bq.dataset(DATASET).table('donation_ingestion_runs').exists();
  const [priorRuns] = hasRuns ? await bq.query({query:`SELECT run_id,collected_at FROM \`${PROJECT}.${DATASET}.donation_ingestion_runs\` ORDER BY collected_at DESC LIMIT 1`,maximumBytesBilled:'100000000'}) : [[]];
  assert(!incremental||priorRuns.length,'Incremental refresh requires a historical baseline');
  const priorRun=priorRuns[0];
  const priorAt=priorRun?.collected_at?.value??priorRun?.collected_at;
  const [previousPayments] = incremental ? await bq.query({query:`SELECT payment_id,collector_id,created_at,last_observed_at FROM \`${PROJECT}.${DATASET}.donation_payments\``,maximumBytesBilled:'200000000'}) : [[]];
  const previousIds=new Set(previousPayments.map(p=>p.payment_id));
  const weekly=incremental && new Intl.DateTimeFormat('en-US',{timeZone:'America/Santiago',weekday:'short'}).format(new Date(observedAt))==='Sat';
  const updateStart=Date.parse(priorAt??observedAt)-3*86400000;
  const start = incremental ? (weekly ? Date.parse(observedAt)-365*86400000 : updateStart) : Date.parse(option('start', '2020-01-01T00:00:00Z'));
  const end = Date.parse(option('end', observedAt));
  assert(Number.isFinite(start) && Number.isFinite(end) && start < end && end <= Date.now(), 'Invalid historical time window');
  const runId = `${observedAt.replace(/[-:.TZ]/g, '')}_${randomUUID().slice(0, 8)}`;
  const dir = path.join(root, '.cache/donation-backfill', runId);
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const owner = (await mpRequest(token, '/users/me')).body;
  const collector = id(owner.id);
  if (cloudRuntime) assert.equal(collector,app.DONATION_COLLECTOR_ID,'Unexpected configured collector');
  assert(previousPayments.every(p=>p.collector_id===collector),'Stored collector mismatch');
  const snapshot = await sourceSnapshot(ff, club, runId, observedAt);
  const [catalog] = await bq.query({ query: `SELECT DISTINCT EventoID FROM \`${PROJECT}.glovox.categoriaEvento\` WHERE EventoID IS NOT NULL`, maximumBytesBilled: '100000000' });
  // Retain previous source links when operational rows have since been removed.
  const [hasArchive] = await bq.dataset(DATASET).table('donation_event_links').exists();
  if (hasArchive) {
    const [archived] = await bq.query({ query: `SELECT * FROM \`${PROJECT}.${DATASET}.donation_event_links\``, maximumBytesBilled: '200000000' });
    const keys = new Set(snapshot.links.map(linkKey));
    const eventKeys = new Set(snapshot.events.map(e => `${e.source_app}:${e.source_event_id}`));
    for (const row of archived) if (!keys.has(linkKey(row))) {
      for (const key of ['event_date', 'source_created_at', 'source_updated_at']) row[key] = row[key]?.value ?? row[key];
      row.observed_at = observedAt; row.run_id = runId;
      snapshot.links.push(row); row.payment_ids.forEach(p => snapshot.known.add(p));
      if (!eventKeys.has(`${row.source_app}:${row.source_event_id}`)) {
        snapshot.events.push(row); eventKeys.add(`${row.source_app}:${row.source_event_id}`);
      }
    }
  }
  const indexes = buildIndexes(snapshot.links, snapshot.events);
  const catalogIds = new Set(catalog.map(r => r.EventoID));
  const [hasReviews]=await bq.dataset(DATASET).table('donation_recovery_reviews').exists();
  assert(!cloudRuntime||hasReviews,'Historical review registry is required');
  const reviewState=hasReviews?await reviewSnapshot(bq,tableName('donation_recovery_reviews')):{reviews:[],fingerprint:'empty'};
  const reviews=reviewState.reviews;
  const reviewMap=new Map(reviews.map(r=>[paymentKey(r),r]));
  assert.equal(reviewMap.size,reviews.length,'Duplicate historical review keys');
  const payments = new Map();
  const scanned = new Set();
  const windows = [];
  let earliest = null;
  const remember = (p) => {
    const normalized = normalizePayment(p, indexes, catalogIds, runId, observedAt);
    const row = normalized ? applyRecovery(normalized,reviewMap.get(paymentKey(normalized)),catalogIds) : null;
    if (row) {
      assert.equal(row.collector_id, collector, 'Unexpected collector in donation response');
      const previous = payments.get(row.payment_id);
      if (!previous || previous.provider_updated_at <= row.provider_updated_at) payments.set(row.payment_id, row);
    }
  };
  async function scan(range, from) { await scanWindow(async (a, z, offset) => {
    const params = new URLSearchParams({ sort: range, criteria: 'asc', range, begin_date: timestamp(a), end_date: timestamp(z), limit: '100', offset: String(offset) });
    const { body } = await mpRequest(token, `/v1/payments/search?${params}`);
    assert(body?.paging && Array.isArray(body.results), 'Malformed provider search response');
    return body;
  }, from, end, async window => {
    for (const p of window.rows) {
      scanned.add(id(p.id)); remember(p);
      const created = timestamp(p.date_created);
      if (!earliest || created < earliest) earliest = created;
    }
    windows.push({ range, start: window.start, end: window.end, total: window.total });
    await writeJson(path.join(dir, 'progress.json'), { run_id: runId, completed_windows: windows.length, scanned: scanned.size, donation_payments: payments.size });
    log('provider_window', { start: window.start, end: window.end, payments: window.total, donations_so_far: payments.size });
  }); }
  await scan('date_created', start);
  if(incremental)await scan('date_last_updated',updateStart);
  const issues = [];
  let recovered = 0;
  const fetchIds=new Set([...snapshot.known].filter(p=>!incremental||!previousIds.has(p)));
  if(incremental){
    // Rotate older records to discover refunds outside provider search retention.
    previousPayments.sort((a,b)=>String(a.last_observed_at?.value??a.last_observed_at).localeCompare(String(b.last_observed_at?.value??b.last_observed_at))||a.payment_id.localeCompare(b.payment_id));
    previousPayments.filter(p=>!payments.has(p.payment_id)).slice(0,200).forEach(p=>fetchIds.add(p.payment_id));
    previousPayments.filter(p=>Date.parse(p.created_at?.value??p.created_at)>=start&&!payments.has(p.payment_id)).forEach(p=>fetchIds.add(p.payment_id));
  }
  for (const paymentId of fetchIds) if (!payments.has(paymentId)) {
    const response = await mpRequest(token, `/v1/payments/${encodeURIComponent(paymentId)}`);
    if (response.status === 404) {
      issues.push({ run_id: runId, payment_id: paymentId, reason: 'provider_payment_not_found', http_status: 404,
        source_links: JSON.stringify((indexes.byPayment.get(paymentId) ?? []).map(linkKey)), observed_at: observedAt });
      if(incremental)throw new Error('Known payment unavailable; previous publication retained');
    } else { remember(response.body); assert(payments.has(paymentId), 'Known donation payment could not be classified'); recovered++; }
  }
  const rows = [...payments.values()].sort((a, z) => a.payment_id.localeCompare(z.payment_id));
  assert(rows.length > 0, 'No donations found; refusing an empty historical load');
  const files = {};
  files.donation_payments = await writeNdjson(path.join(dir, 'donation_payments.ndjson'), rows);
  files.donation_event_links = await writeNdjson(path.join(dir, 'donation_event_links.ndjson'), snapshot.links);
  files.donation_fetch_issues = await writeNdjson(path.join(dir, 'donation_fetch_issues.ndjson'), issues);
  const report = { run_id: runId, project: PROJECT, dataset: DATASET, schema_version: VERSION, requested_start: timestamp(start), requested_end: timestamp(end),
    collected_at: observedAt, parent_run_id:priorRun?.run_id??null, recovery_registry_hash:reviewState.fingerprint, mode:incremental?(weekly?'weekly_reconciliation':'incremental'):'historical', collector_id: collector, scanned_payment_count: scanned.size, donation_payment_count: rows.length,
    known_payment_ids: snapshot.known.size, recovered_by_id: recovered, fetch_issue_count: issues.length, source_link_count: snapshot.links.length,
    earliest_search_payment: earliest, summary: summarize(rows), windows,
    coverage_note: 'Provider search retention limits historical completeness. Known source IDs are fetched individually. Unmapped payments are retained without inferred event attribution.', files };
  await writeJson(path.join(dir, 'manifest.json'), report);
  log('collection_complete', { run_dir: dir, ...Object.fromEntries(Object.entries(report).filter(([k]) => !['windows', 'files', 'collector_id'].includes(k))) });
  return dir;
}

function tableName(name, dataset=DATASET) { assert(/^[a-zA-Z0-9_]+$/.test(dataset)&&/^[a-z0-9_]+$/.test(name)); return `\`${PROJECT}.${dataset}.${name}\``; }
async function ensureTable(bq, name, config) {
  const table = bq.dataset(DATASET).table(name);
  const [exists] = await table.exists();
  if (exists) {
    const [m] = await table.getMetadata();
    assert.equal(m.labels?.managed_by, 'donation-backfill', `Existing table ${name} is not owned by this pipeline`);
    assert.deepEqual(m.schema.fields.map(f => [f.name, f.type, f.mode ?? 'NULLABLE']), config.schema.map(f => [f.name, f.type, f.mode]));
  } else {
    const opts = { schema: { fields: config.schema }, labels: { managed_by: 'donation-backfill', schema_version: VERSION },
      description: 'Donation historical ingestion. No payer, card, identity, contact or ticket access data. See scripts/donations/README.md.' };
    if (name === 'donation_payments') { opts.timePartitioning = { type: 'MONTH', field: 'created_at' }; opts.clustering = { fields: ['donation_type', 'event_external_id', 'status'] }; }
    await table.create(opts);
  }
  return table;
}

function mergeSql(name, staging, config) {
  const columns = config.schema.map(f => f.name);
  const updates = columns.filter(c => !config.keys.includes(c) && c !== 'first_observed_at').map(c => `T.${c}=S.${c}`).join(',');
  const guard = name === 'donation_payments'
    ? ' AND (S.provider_updated_at > T.provider_updated_at OR (S.provider_updated_at = T.provider_updated_at AND S.last_observed_at >= T.last_observed_at))'
    : name === 'donation_event_links' ? ' AND S.observed_at >= T.observed_at' : '';
  return `MERGE ${tableName(name)} T USING ${tableName(staging,stageDataset)} S ON ${config.keys.map(k => `T.${k}=S.${k}`).join(' AND ')}
    WHEN MATCHED${guard} THEN UPDATE SET ${updates}
    WHEN NOT MATCHED THEN INSERT (${columns.join(',')}) VALUES (${columns.map(c => `S.${c}`).join(',')});`;
}

export async function apply(runDir) {
  const dir = path.resolve(runDir??option('run-dir', ''));
  assert(dir.startsWith(path.join(root, '.cache/donation-backfill') + path.sep), 'Use a collected private run directory');
  const manifestText = await fs.readFile(path.join(dir, 'manifest.json'), 'utf8');
  const report = JSON.parse(manifestText);
  assert.equal(report.project, PROJECT); assert.equal(report.dataset, DATASET); assert.equal(report.schema_version, VERSION);
  assert(/^[0-9]+_[a-f0-9]+$/.test(report.run_id));
  const runId = report.run_id;
  const { bq } = await clients();
  const [hasReviews]=await bq.dataset(DATASET).table('donation_recovery_reviews').exists();
  const reviewState=hasReviews?await reviewSnapshot(bq,tableName('donation_recovery_reviews')):{fingerprint:'empty',reviews:[]};
  assert.equal(report.recovery_registry_hash??'empty',reviewState.fingerprint,'Historical review registry changed; recollect before applying');
  const [dataset] = await bq.dataset(cloudRuntime?stageDataset:DATASET).getMetadata();
  assert.equal(dataset.location, 'US', 'Unexpected dataset location');
  const tables = [];
  for (const [name, file] of Object.entries(report.files)) {
    assert(configs[name], 'Unexpected manifest table');
    const bytes = await fs.readFile(path.join(dir, `${name}.ndjson`));
    assert.equal(hash(bytes), file.sha256, 'Collected artifact hash mismatch');
    assert.equal(bytes.toString().split('\n').filter(Boolean).length, file.count, 'Collected artifact row count mismatch');
  }
  const runRow = { run_id: runId, schema_version: VERSION, requested_start: report.requested_start, requested_end: report.requested_end,
    collected_at: report.collected_at, applied_at: timestamp(Date.now()), payment_count: report.donation_payment_count, link_count: report.source_link_count,
    fetch_issue_count: report.fetch_issue_count, manifest_sha256: hash(manifestText), report: manifestText };
  await writeNdjson(path.join(dir, 'donation_ingestion_runs.ndjson'), [runRow]);
  for (const [name, config] of Object.entries(configs)) {
    await ensureTable(bq, name, config);
    const stage = `${name}_stage_${runId}`;
    const stageTable = bq.dataset(stageDataset).table(stage);
    const [exists] = await stageTable.exists();
    if (!exists) await stageTable.create({ schema: { fields: config.schema }, expirationTime: String(Date.now() + 86400000), labels: { managed_by: 'donation-backfill' } });
    const count = name === 'donation_ingestion_runs' ? 1 : report.files[name].count;
    if (count) await stageTable.load(path.join(dir, `${name}.ndjson`), { sourceFormat: 'NEWLINE_DELIMITED_JSON', schema: { fields: config.schema }, writeDisposition: 'WRITE_TRUNCATE', location: 'US' });
    tables.push({ name, stage, config, stageTable, count });
    log('staged', { table: name, rows: count });
  }
  const assertions = tables.map(({ name, stage, config, count }) => `ASSERT (SELECT COUNT(*) FROM ${tableName(stage,stageDataset)})=${count} AS '${name} stage count';
    ASSERT NOT EXISTS(SELECT 1 FROM ${tableName(stage,stageDataset)} GROUP BY ${config.keys.join(',')} HAVING COUNT(*)>1) AS '${name} stage duplicate keys';
    ASSERT NOT EXISTS(SELECT 1 FROM ${tableName(name)} GROUP BY ${config.keys.join(',')} HAVING COUNT(*)>1) AS '${name} target duplicate keys';`).join('\n');
  const paymentStage=tableName(tables.find(t=>t.name==='donation_payments').stage,stageDataset);
  const [hasLock]=await bq.dataset(DATASET).table('donation_pipeline_lock').exists();
  assert(hasLock,'Provision the publication lock before applying');
  const guard=report.parent_run_id===undefined?'':`ASSERT COALESCE((SELECT run_id FROM ${tableName('donation_ingestion_runs')} ORDER BY collected_at DESC LIMIT 1),'') IN (@parentRun,@runId) AS 'Concurrent publication; recollect';`;
  await bq.query({ query: `BEGIN TRANSACTION;
    UPDATE ${tableName('donation_pipeline_lock')} SET revision=revision+1 WHERE id=1;
    ASSERT (SELECT COUNT(*)=1 FROM ${tableName('donation_pipeline_lock')}) AS 'Missing publication lock';
    ${guard}
    ${hasReviews?`ASSERT ${reviewHashSql(tableName('donation_recovery_reviews'))}=@reviewHash AS 'Historical reviews changed during collection';`:''}
    ${assertions}
    ${tables.map(t => mergeSql(t.name, t.stage, t.config)).join('\n')}
    ASSERT (SELECT COUNT(*) FROM ${tableName('donation_payments')} WHERE run_id=@runId)=@paymentCount AS 'Stale or incomplete payment publication';
    ASSERT NOT EXISTS(SELECT collector_id,payment_id,status,currency,gross_amount,refunded_amount,mapping_status FROM ${paymentStage}
      EXCEPT DISTINCT SELECT collector_id,payment_id,status,currency,gross_amount,refunded_amount,mapping_status FROM ${tableName('donation_payments')} WHERE run_id=@runId) AS 'Payment reconciliation failed';
    COMMIT TRANSACTION;`, params:{parentRun:report.parent_run_id??'',reviewHash:reviewState.fingerprint,runId,paymentCount:report.donation_payment_count},location: 'US', maximumBytesBilled: '1000000000' });
  const [counts] = await bq.query({ query: `SELECT COUNT(*) n FROM ${tableName('donation_payments')} WHERE run_id=@runId`, params: { runId }, location: 'US', maximumBytesBilled: '1000000000' });
  assert.equal(Number(counts[0].n), report.donation_payment_count, 'Target payment count differs from collected run');
  const [groups] = await bq.query({ query: `SELECT donation_type,currency,status,mapping_status,live_mode,COUNT(*) payment_count,CAST(SUM(gross_amount) AS STRING) gross_amount,CAST(SUM(refunded_amount) AS STRING) refunded_amount
    FROM ${tableName('donation_payments')} WHERE run_id=@runId GROUP BY 1,2,3,4,5`, params: { runId }, location: 'US', maximumBytesBilled: '1000000000' });
  const ordered = rows => rows.map(r => ({ ...r, gross_amount: String(r.gross_amount), refunded_amount: String(r.refunded_amount), payment_count: Number(r.payment_count) })).sort((a,b) => JSON.stringify([a.donation_type,a.currency,a.status,a.mapping_status,a.live_mode]).localeCompare(JSON.stringify([b.donation_type,b.currency,b.status,b.mapping_status,b.live_mode])));
  assert.deepEqual(ordered(groups), ordered(report.summary), 'BigQuery financial totals differ from collected provider totals');
  const viewSql = cloudRuntime ? null : await fs.readFile(path.join(root, 'db/bigquery/donations.sql'), 'utf8');
  for (const name of ['donation_unmapped_payments', 'donations_by_event']) {
    const view = bq.dataset(DATASET).table(name);
    const [exists] = await view.exists();
    if (exists) { const [metadata] = await view.getMetadata(); assert.equal(metadata.labels?.managed_by, 'donation-backfill', 'Unowned view name'); }
  }
  if(viewSql)await bq.query({ query: viewSql, location: 'US', maximumBytesBilled: '1000000000' });
  const [unmapped] = await bq.query({ query: `SELECT mapping_reason,donation_type,status,currency,COUNT(*) payment_count,CAST(SUM(gross_amount) AS STRING) gross_amount FROM ${tableName('donation_unmapped_payments')} GROUP BY 1,2,3,4 ORDER BY 1,2,3`, location: 'US', maximumBytesBilled: '1000000000' });
  await writeJson(path.join(dir, 'verification.json'), { verified_at: timestamp(Date.now()), run_id: runId, payment_count: Number(counts[0].n), summary: ordered(groups), unmapped });
  for (const t of tables) await t.stageTable.delete();
  log('load_verified', { run_id: runId, payment_count: Number(counts[0].n), unmapped });
  return {run_id:runId,payment_count:Number(counts[0].n),unmapped};
}

if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try {
  if (command === 'collect') await collect({incremental:args.includes('--incremental')});
  else if (command === 'apply') await apply();
  else if (command === 'sync') await apply(await collect({incremental:true}));
  else throw new Error('Usage: node scripts/donations/backfill.mjs collect [--start ISO] [--end ISO] | apply --run-dir PATH');
} catch (error) {
  // Never print credential-bearing HTTP/SQL request objects or whole provider responses.
  console.error(JSON.stringify({ stage: 'failed', error: error.message, code: error.code ?? null }));
  process.exitCode = 1;
}

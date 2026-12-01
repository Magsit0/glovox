import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIndexes, normalizePayment, parseReference, postgresUtcTypes, scanWindow, sumDecimal, summarize } from './core.mjs';

test('Prisma naive timestamps stay UTC across host timezones and DST', () => {
  const original = process.env.TZ;
  try {
    for (const zone of ['UTC', 'America/Santiago', 'Pacific/Auckland']) {
      process.env.TZ = zone;
      for (const value of ['2026-02-26 14:33:11.132', '2026-04-14 02:40:21.661']) {
        assert.equal(postgresUtcTypes.utcTimestamp.parse(value).toISOString(), `${value.replace(' ', 'T')}Z`);
      }
    }
  } finally { if (original === undefined) delete process.env.TZ; else process.env.TZ = original; }
});

const now = '2026-12-01T12:00:00.000Z';
const event = (app, id, external = 'GLO100') => ({ source_app: app, source_event_id: id, event_external_id: external, event_name: 'Synthetic event', event_date: now });
const link = (app, type, entity, eventId, payments = [], donationType = 'courtesy') => ({ source_app: app, entity_type: type, entity_id: entity,
  source_event_id: eventId, payment_ids: payments, donation_type: donationType, source_created_at: '2026-01-01T00:00:00Z' });
const payment = (overrides = {}) => ({ id: 123, collector_id: 456, external_reference: 'DONATION', description: 'Donation 1', status: 'approved', currency_id: 'CLP',
  live_mode: true, transaction_amount: 3000, transaction_amount_refunded: 0, date_created: now, date_approved: now, date_last_updated: now, ...overrides });
const normalize = (p, links = [], events = []) => normalizePayment(p, buildIndexes(links, events), new Set(['GLO100']), 'test', now);

test('all five donation reference families are recognized without admitting membership', () => {
  for (const [ref, description, kind] of [['DONATION', 'Donation 1', 'courtesy'], ['YOGA', 'Yoga 2', 'yoga'], ['INVITE:3:mandatory', '', 'courtesy'], ['yoga:reg', '', 'yoga'], ['amigo:invite:attempt', '', 'courtesy']]) {
    assert.equal(parseReference(ref, description).donation_type, kind);
  }
  assert.equal(normalize(payment({ external_reference: 'PRIME' })), null);
  assert.equal(normalize(payment({ external_reference: null, collector_id: undefined })), null);
  assert.equal(parseReference('INVITE:3:unexpected'), null);
});

test('legacy IDs resolve via the correct source namespace', () => {
  const row = normalize(payment(), [link('ff', 'invitation', '1', '5')], [event('ff', '5'), event('club', '5', 'OTHER')]);
  assert.equal(row.event_external_id, 'GLO100');
  assert.equal(row.mapping_status, 'mapped');
});

test('a payment missing its invitation is retained with an explicit reason', () => {
  const row = normalize(payment());
  assert.equal(row.mapping_status, 'unmapped');
  assert.equal(row.mapping_reason, 'source_entity_not_found');
  assert.equal(row.gross_amount, '3000');
});

test('saved ID and conflicting provider metadata do not silently choose an event', () => {
  const row = normalize(payment({ external_reference: 'INVITE:1:mandatory', metadata: { event_id: 6 } }),
    [link('ff', 'invitation', '1', '5', ['123'])], [event('ff', '5'), event('ff', '6', 'GLO200')]);
  assert.equal(row.mapping_status, 'conflict');
  assert.equal(row.event_external_id, null);
});

test('a migrated/duplicated source link still represents one financial payment', () => {
  const row = normalize(payment({ external_reference: 'amigo:invite:attempt' }),
    [link('club', 'amigo_invite', 'invite', '5', ['123']), link('club', 'amigo_attempt', 'attempt', '5', ['123'])], [event('club', '5')]);
  assert.equal(row.mapping_status, 'mapped');
  assert.equal(summarize([row])[0].payment_count, 1);
  assert.equal(summarize([row])[0].gross_amount, '3000');
});

test('a newer source entity does not steal an old payment through a recycled ID', () => {
  const future = { ...link('ff', 'invitation', '1', '5'), source_created_at: '2027-01-01T00:00:00Z' };
  assert.equal(normalize(payment(), [future], [event('ff', '5')]).mapping_reason, 'source_entity_created_after_payment');
  assert.equal(normalize(payment(), [{ ...future, payment_ids: ['123'] }], [event('ff', '5')]).mapping_status, 'mapped');
});

test('financial projection excludes identity, card, contact and arbitrary metadata', () => {
  const row = normalize(payment({ payer: { email: 'private@example.invalid' }, card: { last_four_digits: '9999' }, metadata: { secret: 'private-value' } }));
  const output = JSON.stringify(row);
  assert(!output.includes('private@example.invalid'));
  assert(!output.includes('9999'));
  assert(!output.includes('private-value'));
});

test('decimal totals retain provider precision and refunds', () => {
  assert.equal(sumDecimal(['0.1', '0.2', '1234.000000001', '-34']), '1200.300000001');
  const row = normalize(payment({ status: 'refunded', transaction_amount_refunded: 3000, fee_details: [{ amount: 95.7 }] }));
  assert.equal(row.refunded_amount, '3000');
  assert.equal(row.fee_amount, '95.7');
  assert.equal(summarize([row])[0].status, 'refunded');
});

test('a missing global catalog entry is distinct from a missing event association', () => {
  const row = normalize(payment(), [link('ff', 'invitation', '1', '5')], [event('ff', '5', 'PROVIDER-77')]);
  assert.equal(row.mapping_status, 'mapped');
  assert.equal(row.catalog_status, 'missing');
});

test('adaptive pagination includes split-boundary records and validates coverage', async () => {
  const source = Array.from({ length: 11 }, (_, index) => ({ id: index + 1, time: index }));
  const ids = new Set();
  await scanWindow(async (start, end, offset) => {
    const rows = source.filter(r => r.time >= start && r.time <= end);
    return { paging: { total: rows.length }, results: rows.slice(offset, offset + 2) };
  }, 0, 10, async window => window.rows.forEach(r => ids.add(r.id)), 4);
  assert.equal(ids.size, 11);
});

test('a truncated provider page aborts instead of silently publishing partial history', async () => {
  await assert.rejects(scanWindow(async (_start, _end, offset) => ({ paging: { total: 3 }, results: offset === 0 ? [{ id: 1 }] : [] }), 0, 10, async () => {}), /incomplete/);
});

test('a changing total aborts instead of silently dropping payments', async () => {
  await assert.rejects(scanWindow(async (_start, _end, offset) => ({ paging: { total: offset ? 4 : 3 }, results: [{ id: offset + 1 }] }), 0, 10, async () => {}), /changed/);
});

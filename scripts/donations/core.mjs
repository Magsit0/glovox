import assert from 'node:assert/strict';

export const VERSION = '1';
export const DATASET = 'comunidadGlovox';
export const PROJECT = 'root-emissary-313321';

// Prisma stores DateTime as UTC in timestamp-without-time-zone columns.
// postgres.js otherwise parses them in the host timezone (DST included).
export const postgresUtcTypes = {
  utcTimestamp: {
    to: 1114, from: [1114],
    serialize: value => timestamp(value).replace(/Z$/, ''),
    parse: value => new Date(`${value.replace(' ', 'T')}Z`),
  },
};

export function id(value) {
  if (value == null || value === '') return null;
  if (typeof value === 'number') assert(Number.isSafeInteger(value), 'Unsafe numeric ID');
  return String(value);
}

export function decimal(value) {
  if (value == null) return null;
  const text = String(value);
  assert(/^-?\d+(\.\d{1,9})?$/.test(text), `Invalid decimal: ${text}`);
  return text;
}

export function sumDecimal(values) {
  const scale = 1_000_000_000n;
  const total = values.reduce((acc, value) => {
    const text = decimal(value ?? 0);
    const negative = text.startsWith('-');
    const [whole, fraction = ''] = text.replace(/^-/, '').split('.');
    const number = BigInt(whole) * scale + BigInt(fraction.padEnd(9, '0'));
    return acc + (negative ? -number : number);
  }, 0n);
  const absolute = total < 0n ? -total : total;
  const fraction = String(absolute % scale).padStart(9, '0').replace(/0+$/, '');
  return `${total < 0n ? '-' : ''}${absolute / scale}${fraction ? `.${fraction}` : ''}`;
}

export function timestamp(value) {
  if (value == null) return null;
  const date = new Date(value);
  assert(Number.isFinite(date.getTime()), 'Invalid timestamp');
  return date.toISOString();
}

export function parseReference(reference, description = '') {
  let m;
  if (reference === 'DONATION') return { source_app: 'ff', donation_type: 'courtesy', entity_type: 'invitation', entity_id: /^Donation (\d+)$/.exec(description)?.[1] ?? null, subtype: null };
  if (reference === 'YOGA') return { source_app: 'ff', donation_type: 'yoga', entity_type: 'yoga_registration', entity_id: /^Yoga (\d+)$/.exec(description)?.[1] ?? null, subtype: null };
  if ((m = /^INVITE:(\d+):(mandatory|voluntary)$/.exec(reference ?? ''))) return { source_app: 'ff', donation_type: 'courtesy', entity_type: 'invitation', entity_id: m[1], subtype: m[2] };
  if ((m = /^yoga:([^:]+)$/.exec(reference ?? ''))) return { source_app: 'club', donation_type: 'yoga', entity_type: 'yoga_registration', entity_id: m[1], subtype: null };
  if ((m = /^amigo:([^:]+)(?::([^:]+))?$/.exec(reference ?? ''))) return { source_app: 'club', donation_type: 'courtesy', entity_type: 'amigo_invite', entity_id: m[1], attempt_id: m[2] ?? null, subtype: 'amigos' };
  return null;
}

export const linkKey = (row) => `${row.source_app}:${row.entity_type}:${row.entity_id}`;

export function buildIndexes(links, events) {
  const byEntity = new Map();
  const byPayment = new Map();
  for (const row of links) {
    assert(!byEntity.has(linkKey(row)), 'Duplicate source entity');
    byEntity.set(linkKey(row), row);
    for (const paymentId of row.payment_ids) {
      const bucket = byPayment.get(paymentId) ?? [];
      bucket.push(row);
      byPayment.set(paymentId, bucket);
    }
  }
  return { byEntity, byPayment, events: new Map(events.map(e => [`${e.source_app}:${e.source_event_id}`, e])) };
}

export function normalizePayment(payment, indexes, catalogIds, runId, observedAt) {
  const paymentId = id(payment.id);
  const parsed = parseReference(payment.external_reference, payment.description);
  const direct = indexes.byPayment.get(paymentId) ?? [];
  if (!parsed && !direct.length) return null;
  assert(paymentId && id(payment.collector_id), 'Missing provider payment key');
  assert(typeof payment.status === 'string' && typeof payment.currency_id === 'string', 'Missing provider status or currency');
  assert(payment.transaction_amount != null && payment.date_created != null, 'Missing provider amount or creation date');
  const evidence = [];
  let temporalMismatch = false;
  const add = (row, method) => {
    if (!row) return;
    const event = indexes.events.get(`${row.source_app}:${row.source_event_id}`);
    evidence.push({ method, source_app: row.source_app, entity_type: row.entity_type ?? null, entity_id: row.entity_id ?? null,
      source_event_id: row.source_event_id, event_external_id: event?.event_external_id ?? row.event_external_id ?? null,
      event_name: event?.event_name ?? row.event_name ?? null, event_date: event?.event_date ?? row.event_date ?? null,
      donation_type: row.donation_type ?? parsed?.donation_type ?? null });
  };
  direct.forEach(row => add(row, 'saved_payment_id'));
  const addReference = (row, method) => {
    // A recycled identifier must not assign an old payment to a newly created entity.
    // Saved payment IDs remain stronger evidence for legitimately migrated records.
    if (row?.source_created_at && Date.parse(row.source_created_at) > Date.parse(payment.date_created) + 600000) {
      temporalMismatch = true;
      return;
    }
    add(row, method);
  };
  if (parsed?.entity_id) addReference(indexes.byEntity.get(linkKey(parsed)), 'provider_reference');
  if (parsed?.attempt_id) addReference(indexes.byEntity.get(`club:amigo_attempt:${parsed.attempt_id}`), 'provider_attempt_reference');
  // FF's numeric event IDs are local to FF. Never interpret arbitrary provider metadata as a global ID.
  if (parsed?.source_app === 'ff' && /^INVITE:/.test(payment.external_reference ?? '') && payment.metadata?.event_id != null) {
    const event = indexes.events.get(`ff:${id(payment.metadata.event_id)}`);
    if (event) add(event, 'provider_event_metadata');
  }
  const types = new Set([parsed?.donation_type, ...direct.map(x => x.donation_type)].filter(Boolean));
  const keys = new Set(evidence.map(e => e.event_external_id ?? `${e.source_app}:${e.source_event_id}`));
  const mappingStatus = types.size > 1 || keys.size > 1 ? 'conflict' : evidence.length && evidence[0].event_external_id ? 'mapped' : 'unmapped';
  const chosen = mappingStatus === 'mapped' ? evidence[0] : null;
  const reason = mappingStatus === 'conflict' ? 'conflicting_source_evidence' : mappingStatus === 'mapped' ? null :
    evidence.length ? 'missing_event_external_id' : temporalMismatch ? 'source_entity_created_after_payment' : parsed?.entity_id ? 'source_entity_not_found' : 'unparseable_reference';
  const feeDetails = (payment.fee_details ?? []).map(f => ({ type: f.type ?? null, fee_payer: f.fee_payer ?? null, amount: decimal(f.amount) }));
  return {
    collector_id: id(payment.collector_id), payment_id: paymentId,
    donation_type: types.size === 1 ? [...types][0] : 'conflict',
    source_app: parsed?.source_app ?? direct[0]?.source_app ?? null,
    reference_kind: payment.external_reference === 'DONATION' || payment.external_reference === 'YOGA' ? payment.external_reference : parsed ? payment.external_reference.split(':')[0] : 'saved_payment_id',
    external_reference: parsed ? payment.external_reference : null,
    entity_type: parsed?.entity_type ?? direct[0]?.entity_type ?? null,
    entity_id: parsed?.entity_id ?? direct[0]?.entity_id ?? null,
    donation_subtype: parsed?.subtype ?? null,
    status: payment.status, status_detail: payment.status_detail ?? null,
    live_mode: payment.live_mode ?? null, currency: payment.currency_id,
    gross_amount: decimal(payment.transaction_amount), refunded_amount: decimal(payment.transaction_amount_refunded ?? 0),
    fee_amount: feeDetails.length ? sumDecimal(feeDetails.map(f => f.amount)) : null,
    provider_net_amount: decimal(payment.transaction_details?.net_received_amount),
    created_at: timestamp(payment.date_created), approved_at: timestamp(payment.date_approved),
    provider_updated_at: timestamp(payment.date_last_updated ?? payment.date_created),
    event_external_id: chosen?.event_external_id ?? null, event_name: chosen?.event_name ?? null,
    event_date: chosen?.event_date ?? null, mapping_status: mappingStatus, mapping_reason: reason,
    catalog_status: chosen ? catalogIds.has(chosen.event_external_id) ? 'present' : 'missing' : 'unresolved',
    mapping_evidence: JSON.stringify(evidence),
    provider_financial_details: JSON.stringify({ fee_details: feeDetails,
      refunds: (payment.refunds ?? []).map(r => ({ id: id(r.id), amount: decimal(r.amount), status: r.status ?? null, created_at: timestamp(r.date_created) })),
      payment_method_id: payment.payment_method_id ?? null, payment_type_id: payment.payment_type_id ?? null,
      metadata: parsed?.source_app === 'ff' ? { event_id: id(payment.metadata?.event_id), invitation_id: id(payment.metadata?.invitation_id), code_type: payment.metadata?.code_type ?? null } : {},
    }),
    first_observed_at: observedAt, last_observed_at: observedAt, run_id: runId,
  };
}

export function summarize(payments) {
  const groups = new Map();
  for (const row of payments) {
    const key = JSON.stringify([row.donation_type, row.currency, row.status, row.mapping_status, row.live_mode]);
    const group = groups.get(key) ?? { donation_type: row.donation_type, currency: row.currency, status: row.status, mapping_status: row.mapping_status, live_mode: row.live_mode, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ rows, ...group }) => ({ ...group, payment_count: rows.length, gross_amount: sumDecimal(rows.map(x => x.gross_amount)), refunded_amount: sumDecimal(rows.map(x => x.refunded_amount)) }));
}

export async function scanWindow(request, start, end, onWindow, ceiling = 900) {
  const first = await request(start, end, 0);
  const total = first.paging.total;
  assert(Number.isInteger(total) && total >= 0, 'Invalid provider paging total');
  if (total > ceiling) {
    const midpoint = Math.floor((start + end) / 2);
    assert(midpoint > start && midpoint < end, 'Too many payments in an indivisible time window');
    // Inclusive overlap avoids losing payments exactly on a split boundary. The caller deduplicates IDs.
    await scanWindow(request, start, midpoint, onWindow, ceiling);
    await scanWindow(request, midpoint, end, onWindow, ceiling);
    return;
  }
  const rows = [...first.results];
  for (let offset = first.results.length; offset < total;) {
    const page = await request(start, end, offset);
    assert.equal(page.paging.total, total, 'Provider total changed during pagination; rerun collection');
    assert(page.results.length > 0, 'Provider returned an incomplete page');
    rows.push(...page.results);
    offset += page.results.length;
  }
  assert.equal(rows.length, total, 'Provider page count mismatch');
  assert.equal(new Set(rows.map(p => id(p.id))).size, total, 'Duplicate IDs inside a provider window');
  await onWindow({ start: timestamp(start), end: timestamp(end), total, rows });
}

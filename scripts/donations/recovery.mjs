import { timestamp, sumDecimal } from './core.mjs';

export const recoverySchema = Object.entries({
  collector_id: 'STRING', payment_id: 'STRING', source_app: 'STRING', entity_type: 'STRING', entity_id: 'STRING',
  created_at: 'TIMESTAMP', currency: 'STRING', gross_amount: 'NUMERIC', review_status: 'STRING',
  event_external_id: 'STRING', event_name: 'STRING', event_date: 'TIMESTAMP',
  decision_id: 'STRING', decided_at: 'TIMESTAMP', evidence: 'STRING',
}).map(([name, type]) => ({ name, type, mode: 'NULLABLE' }));

export const paymentKey = p => `${p.collector_id}:${p.payment_id}`;
export const mappingFields = ['event_external_id', 'event_name', 'event_date', 'mapping_status', 'mapping_reason', 'catalog_status', 'mapping_evidence'];
export const reviewHashSql = table => `(SELECT COALESCE(TO_HEX(SHA256(STRING_AGG(TO_JSON_STRING(R),'\\n' ORDER BY collector_id,payment_id))),'empty') FROM ${table} R)`;

export async function reviewSnapshot(bq, table) {
  const [rows]=await bq.query({query:`SELECT ARRAY(SELECT AS STRUCT * FROM ${table} ORDER BY collector_id,payment_id) reviews, ${reviewHashSql(table)} fingerprint`,location:'US',maximumBytesBilled:'100000000'});
  return rows[0];
}

// Decisions are payment-scoped: accepting one invitation payment cannot approve
// another charge or a rejected attempt with the same source entity.
export function applyRecovery(row, review, catalogIds) {
  if (!review) return row;
  const evidence = JSON.parse(row.mapping_evidence ?? '[]').filter(e => e.method !== 'historical_ga4_review');
  evidence.push({ method: 'historical_ga4_review', decision_id: review.decision_id,
    review_status: review.review_status, event_external_id: review.event_external_id,
    evidence: JSON.parse(review.evidence) });
  const result = { ...row, mapping_evidence: JSON.stringify(evidence) };
  const clear = reason => ({ ...result, event_external_id: null, event_name: null, event_date: null,
    mapping_status: 'conflict', mapping_reason: reason, catalog_status: 'unresolved' });
  const same = ['collector_id', 'payment_id', 'source_app', 'entity_type', 'entity_id', 'currency'].every(k => row[k] === review[k])
    && timestamp(row.created_at) === timestamp(review.created_at?.value ?? review.created_at)
    && sumDecimal([row.gross_amount]) === sumDecimal([String(review.gross_amount)]);
  if (!same) return clear('historical_review_payment_mismatch');
  if (review.review_status === 'pending') return { ...clear('historical_candidate_pending_review'), mapping_status: 'unmapped' };
  if (review.review_status !== 'accepted') return clear('historical_review_invalid_status');
  if (row.mapping_status === 'conflict' || (row.event_external_id && row.event_external_id !== review.event_external_id)) {
    return clear('historical_review_source_conflict');
  }
  return { ...result, mapping_status: 'mapped', mapping_reason: 'historical_ga4_reviewed',
    event_external_id: review.event_external_id, event_name: review.event_name,
    event_date: timestamp(review.event_date?.value ?? review.event_date),
    catalog_status: catalogIds.has(review.event_external_id) ? 'present' : 'missing' };
}

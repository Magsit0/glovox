import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRecovery, mappingFields } from './recovery.mjs';
const row = { collector_id:'1', payment_id:'2',source_app:'ff',entity_type:'invitation',entity_id:'3',
  created_at:'2026-01-01T00:00:00Z',currency:'CLP',gross_amount:'2000',status:'approved',refunded_amount:'0',
  event_external_id:null,mapping_status:'unmapped',mapping_evidence:'[]' };
const review = { ...row, review_status:'accepted',event_external_id:'GLO1',event_name:'Synthetic',event_date:null,
  decision_id:'review-1',evidence:'{"method":"synthetic"}' };
const catalog = new Set(['GLO1']);
test('accepted recovery changes only attribution and remains idempotent', () => {
  const result=applyRecovery(row,review,catalog);
  assert.equal(result.mapping_status,'mapped');
  for(const k of Object.keys(row).filter(k=>!mappingFields.includes(k)))assert.equal(result[k],row[k]);
  assert.deepEqual(applyRecovery(result,review,catalog),result);
});
test('pending review is never auto-approved, even when source evidence appears', () => {
  const result=applyRecovery({...row,mapping_status:'mapped',event_external_id:'GLO1'},{...review,review_status:'pending'},catalog);
  assert.equal(result.mapping_status,'unmapped');assert.equal(result.event_external_id,null);
});
test('another payment, source namespace or changed amount cannot inherit an approval', () => {
  for(const change of [{payment_id:'4'},{source_app:'club'},{gross_amount:'3000'},{entity_id:'4'}]){
    assert.equal(applyRecovery({...row,...change},review,catalog).mapping_reason,'historical_review_payment_mismatch');
  }
});
test('later refunds keep attribution without rewriting status or money', () => {
  const result=applyRecovery({...row,status:'refunded',refunded_amount:'2000'},review,catalog);
  assert.equal(result.mapping_status,'mapped');assert.equal(result.status,'refunded');assert.equal(result.refunded_amount,'2000');
});
test('conflicting operational evidence is retained as a conflict', () => {
  const result=applyRecovery({...row,mapping_status:'mapped',event_external_id:'GLO2'},review,catalog);
  assert.equal(result.mapping_status,'conflict');assert.equal(result.event_external_id,null);
});

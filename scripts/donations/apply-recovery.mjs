import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import dotenv from 'dotenv';
import { BigQuery } from '@google-cloud/bigquery';
import { PROJECT, DATASET, sumDecimal, timestamp } from './core.mjs';
import { applyRecovery, mappingFields, paymentKey, recoverySchema } from './recovery.mjs';

const decision = 'ga4_20261201_same_day_amount_v1';
const dir = path.resolve('.cache/donation-backfill/deep-review-20261201');
const env = dotenv.parse(await fs.readFile('.env.local'));
const bq = new BigQuery({ projectId: PROJECT, credentials: JSON.parse(env.BIGQUERY_SYNC_SERVICE_ACCOUNT) });
const fq = name => `\`${PROJECT}.${DATASET}.${name}\``;
const query = (sql, params={}) => bq.query({query:sql,params,location:'US',maximumBytesBilled:'1000000000'});
const bytes=await fs.readFile(path.join(dir,'candidate-associations.ndjson'));
const candidates=bytes.toString().trim().split('\n').map(JSON.parse).filter(r=>r.status==='approved');
assert.equal(candidates.length,441);
const accepted=candidates.filter(r=>r.same_day_amount_observed);
assert.equal(accepted.length,377);assert.equal(sumDecimal(accepted.map(r=>r.gross_amount)),'774000');
assert.equal(sumDecimal(candidates.filter(r=>!r.same_day_amount_observed).map(r=>r.gross_amount)),'149000');
assert.equal(new Set(candidates.map(paymentKey)).size,441);
const [current]=await query(`SELECT * FROM ${fq('donation_payments')}`);
for(const p of current)for(const k of ['created_at','approved_at','provider_updated_at','event_date','first_observed_at','last_observed_at'])p[k]=p[k]?.value??p[k];
const lookup=new Map(current.map(r=>[paymentKey(r),r]));
const [catalogRows]=await query(`SELECT EventoID,MAX(TIMESTAMP(Fecha,'America/Santiago')) event_date FROM \`${PROJECT}.glovox.categoriaEvento\` GROUP BY EventoID`);
const catalog=new Set(catalogRows.map(r=>r.EventoID));
const catalogDates=new Map(catalogRows.map(r=>[r.EventoID,r.event_date?.value??null]));
const now=timestamp(Date.now());
const reviews=candidates.map(c=>{
  const p=lookup.get(paymentKey(c));assert(p,'Missing payment');
  assert.equal(p.status,'approved');assert.equal(p.live_mode,true);assert.equal(p.donation_type,'courtesy');
  assert.equal(p.source_app,'ff');assert.equal(p.entity_type,'invitation');assert.equal(p.entity_id,c.entity_id);
  assert.equal(String(p.gross_amount),c.gross_amount);assert.equal(timestamp(p.created_at),timestamp(c.created_at));
  assert(catalog.has(c.proposed_event_external_id),'Unknown catalog event');
  return {collector_id:p.collector_id,payment_id:p.payment_id,source_app:p.source_app,entity_type:p.entity_type,entity_id:p.entity_id,
    created_at:p.created_at,currency:p.currency,gross_amount:String(p.gross_amount),review_status:c.same_day_amount_observed?'accepted':'pending',
    event_external_id:c.proposed_event_external_id,event_name:c.proposed_event_name,
    event_date:catalogDates.get(c.proposed_event_external_id),decision_id:decision,decided_at:now,
    evidence:JSON.stringify({method:c.evidence_method,analytics_property:c.analytics_property,analytics_window:c.analytics_window,
      page_code_sha256:c.page_code_sha256,same_santiago_day_evidence:c.same_santiago_day_evidence,
      same_day_amount_observed:c.same_day_amount_observed,observed_referrer_amounts:c.observed_referrer_amounts,
      known_control_matches:202,known_control_conflicts:0,source_sha256:createHash('sha256').update(bytes).digest('hex'),
      authorization:'Owner approved only the 377 same-day/same-amount payments; 64 remain pending.'})};
});
const mappings=reviews.map(r=>{
  const p=lookup.get(paymentKey(r));
  assert(p.mapping_status==='unmapped'||JSON.parse(p.mapping_evidence).some(e=>e.decision_id===decision),'Unexpected prior mapping');
  const mapped=applyRecovery(p,r,catalog);
  return {collector_id:p.collector_id,payment_id:p.payment_id,...Object.fromEntries(mappingFields.map(k=>[k,mapped[k]]))};
});
assert.equal(mappings.filter(r=>r.mapping_status==='mapped').length,377);
await fs.writeFile(path.join(dir,'approved-recovery-plan.json'),JSON.stringify({decision,accepted:377,pending:64,gross_accepted:'774000',source_sha256:createHash('sha256').update(bytes).digest('hex'),remote_applied:false},null,2),{mode:0o600});
if(!process.argv.includes('--apply')) { console.log(JSON.stringify({decision,accepted:377,pending:64,mode:'validated_plan'}));process.exit(0); }

async function ensure(name,schema){
 const table=bq.dataset(DATASET).table(name);const [exists]=await table.exists();
 if(!exists)await table.create({schema:{fields:schema},labels:{managed_by:'donation-backfill'}});
 else {const [m]=await table.getMetadata();assert.equal(m.labels?.managed_by,'donation-backfill');}
 return table;
}
await ensure('donation_recovery_reviews',recoverySchema);
await ensure('donation_attribution_runs',[{name:'decision_id',type:'STRING'},{name:'applied_at',type:'TIMESTAMP'},{name:'report',type:'STRING'}]);
await ensure('donation_pipeline_lock',[{name:'id',type:'INTEGER'},{name:'revision',type:'INTEGER'}]);
await query(`MERGE ${fq('donation_pipeline_lock')} T USING (SELECT 1 id) S ON T.id=S.id WHEN NOT MATCHED THEN INSERT (id,revision) VALUES(1,0)`);
const suffix=Date.now().toString();const reviewStage=`donation_recovery_stage_${suffix}`,mapStage=`donation_mapping_stage_${suffix}`;
const mappingSchema=[{name:'collector_id',type:'STRING'},{name:'payment_id',type:'STRING'},...mappingFields.map(name=>({name,type:name==='event_date'?'TIMESTAMP':'STRING'}))];
for(const [name,schema,rows] of [[reviewStage,recoverySchema,reviews],[mapStage,mappingSchema,mappings]]){
 const table=bq.dataset(DATASET).table(name);
 await table.create({schema:{fields:schema},expirationTime:String(Date.now()+86400000),labels:{managed_by:'donation-backfill'}});
 const file=path.join(dir,`${name}.ndjson`);await fs.writeFile(file,rows.map(r=>JSON.stringify(r)).join('\n')+'\n',{mode:0o600});
 await table.load(file,{sourceFormat:'NEWLINE_DELIMITED_JSON',schema:{fields:schema},writeDisposition:'WRITE_TRUNCATE',location:'US'});
}
const [paymentMetadata]=await bq.dataset(DATASET).table('donation_payments').getMetadata();
const financialFields=paymentMetadata.schema.fields.map(f=>f.name).filter(k=>!mappingFields.includes(k)).join(',');
const report=JSON.stringify({decision,accepted:377,pending:64,accepted_gross:'774000',pending_gross:'149000',source_sha256:createHash('sha256').update(bytes).digest('hex')});
await query(`BEGIN TRANSACTION;
 UPDATE ${fq('donation_pipeline_lock')} SET revision=revision+1 WHERE id=1;
 ASSERT (SELECT COUNT(*)=1 FROM ${fq('donation_pipeline_lock')}) AS 'Lock mismatch';
 CREATE TEMP TABLE before_payments AS SELECT * FROM ${fq('donation_payments')};
 ASSERT (SELECT COUNT(*)=441 FROM ${fq(mapStage)}) AS 'Mapping count mismatch';
 ASSERT NOT EXISTS(SELECT 1 FROM ${fq(mapStage)} GROUP BY collector_id,payment_id HAVING COUNT(*)>1) AS 'Duplicate decision key';
 ASSERT NOT EXISTS(SELECT 1 FROM ${fq(reviewStage)} S LEFT JOIN ${fq('donation_payments')} T USING(collector_id,payment_id)
   WHERE T.payment_id IS NULL OR T.entity_id!=S.entity_id OR T.gross_amount!=S.gross_amount OR T.created_at!=S.created_at
     OR T.source_app!=S.source_app OR T.currency!=S.currency OR T.status!='approved' OR T.live_mode IS NOT TRUE
     OR (T.mapping_status!='unmapped' AND NOT CONTAINS_SUBSTR(T.mapping_evidence,@decision))) AS 'Payment changed since review';
 ASSERT NOT EXISTS(SELECT 1 FROM ${fq('donation_recovery_reviews')} T JOIN ${fq(reviewStage)} S USING(collector_id,payment_id)
   WHERE T.decision_id!=S.decision_id OR T.review_status!=S.review_status OR T.event_external_id!=S.event_external_id) AS 'Conflicting prior decision';
 MERGE ${fq('donation_recovery_reviews')} T USING ${fq(reviewStage)} S ON T.collector_id=S.collector_id AND T.payment_id=S.payment_id
 WHEN NOT MATCHED THEN INSERT ROW;
 UPDATE ${fq('donation_payments')} T SET ${mappingFields.map(k=>`${k}=S.${k}`).join(',')}
 FROM ${fq(mapStage)} S WHERE T.collector_id=S.collector_id AND T.payment_id=S.payment_id;
 ASSERT NOT EXISTS((SELECT ${financialFields} FROM before_payments EXCEPT DISTINCT SELECT ${financialFields} FROM ${fq('donation_payments')})
   UNION ALL (SELECT ${financialFields} FROM ${fq('donation_payments')} EXCEPT DISTINCT SELECT ${financialFields} FROM before_payments)) AS 'Non-attribution fields changed';
 ASSERT (SELECT COUNT(*)=377 AND SUM(P.gross_amount)=774000 FROM ${fq('donation_payments')} P JOIN ${fq(reviewStage)} R USING(collector_id,payment_id) WHERE R.review_status='accepted' AND P.mapping_status='mapped') AS 'Accepted reconciliation failed';
 ASSERT (SELECT COUNT(*)=64 AND SUM(P.gross_amount)=149000 FROM ${fq('donation_payments')} P JOIN ${fq(reviewStage)} R USING(collector_id,payment_id) WHERE R.review_status='pending' AND P.mapping_status='unmapped') AS 'Pending reconciliation failed';
 INSERT INTO ${fq('donation_attribution_runs')} SELECT @decision,CURRENT_TIMESTAMP(),@report FROM (SELECT 1) WHERE NOT EXISTS(SELECT 1 FROM ${fq('donation_attribution_runs')} WHERE decision_id=@decision);
 COMMIT TRANSACTION;`,{decision,report});
const [summary]=await query(`SELECT mapping_status,status,COUNT(*) payments,CAST(SUM(gross_amount) AS STRING) gross FROM ${fq('donation_payments')} GROUP BY 1,2 ORDER BY 1,2`);
await fs.writeFile(path.join(dir,'recovery-apply-receipt.json'),JSON.stringify({decision,applied_at:timestamp(Date.now()),summary,accepted:377,pending:64,financial_fields_unchanged:true},null,2),{mode:0o600});
for(const name of [reviewStage,mapStage])await bq.dataset(DATASET).table(name).delete();
console.log(JSON.stringify({decision,accepted:377,pending:64,summary,financial_fields_unchanged:true}));

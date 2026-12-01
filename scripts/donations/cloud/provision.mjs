// Operator-only bootstrap. Credentials travel through memory/stdin, never argv/logs.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import dotenv from 'dotenv';
import postgres from 'postgres';
import {PROJECT,DATASET} from '../core.mjs';
assert(process.argv.includes('--apply'),'Use --apply for the authorized infrastructure bootstrap');
const runtime=`donation-pipeline@${PROJECT}.iam.gserviceaccount.com`;
const scheduler=`donation-scheduler@${PROJECT}.iam.gserviceaccount.com`;
const dir='.cache/donation-backfill/cloud-operations';
await fs.mkdir(dir,{recursive:true,mode:0o700});
function command(args,input,allowFail=false){
 const r=spawnSync('gcloud',[...args,`--project=${PROJECT}`,'--quiet'],{input,encoding:'utf8',maxBuffer:8*1024*1024});
 if(r.status!==0&&!allowFail)throw Error(`gcloud ${args.slice(0,3).join(' ')} failed (details withheld)`);
 return r;
}
for(const [id,email] of [['donation-pipeline',runtime],['donation-scheduler',scheduler]]){
 if(command(['iam','service-accounts','describe',email],undefined,true).status!==0)
  command(['iam','service-accounts','create',id,'--display-name=Donation ingestion']);
}
command(['projects','add-iam-policy-binding',PROJECT,`--member=serviceAccount:${runtime}`,'--role=roles/bigquery.jobUser','--condition=None']);
const token=command(['auth','print-access-token']).stdout.trim();
async function api(resource,method='GET',data){
 const r=await fetch(`https://bigquery.googleapis.com/bigquery/v2/${resource}`,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});
 if(r.status===404)return null;
 if(!r.ok)throw Error(`BigQuery infrastructure HTTP ${r.status}`);
 return r.json();
}
const datasetPath=`projects/${PROJECT}/datasets/donation_ingestion`;
if(!await api(datasetPath))await api(`projects/${PROJECT}/datasets`,'POST',{
 datasetReference:{projectId:PROJECT,datasetId:'donation_ingestion'},location:'US',defaultTableExpirationMs:'86400000',
 labels:{managed_by:'donation-backfill'},description:'Private expiring staging for donation ingestion.',
 access:[{role:'OWNER',specialGroup:'projectOwners'},{role:'WRITER',userByEmail:runtime}],
});
const ds=await api(datasetPath);assert.equal(ds.location,'US');assert.equal(ds.labels.managed_by,'donation-backfill');
assert(ds.access.some(a=>a.userByEmail===runtime&&a.role==='WRITER'),'Staging runtime access missing');
for(const [dataset,tables,role] of [
 [DATASET,['donation_payments','donation_event_links','donation_fetch_issues','donation_ingestion_runs','donation_pipeline_lock'],'roles/bigquery.dataEditor'],
 [DATASET,['donation_recovery_reviews','donation_unmapped_payments','donations_by_event'],'roles/bigquery.dataViewer'],
 ['glovox',['categoriaEvento'],'roles/bigquery.dataViewer'],
])for(const table of tables){
 const resource=`projects/${PROJECT}/datasets/${dataset}/tables/${table}`;
 const policy=await api(`${resource}:getIamPolicy`,'POST',{});assert(policy,'Missing target table');
 policy.bindings??=[];let binding=policy.bindings.find(b=>b.role===role&&!b.condition);
 if(!binding){binding={role,members:[]};policy.bindings.push(binding);}
 if(!binding.members.includes(`serviceAccount:${runtime}`)){binding.members.push(`serviceAccount:${runtime}`);await api(`${resource}:setIamPolicy`,'POST',{policy});}
}
async function secret(name,value){
 const exists=command(['secrets','describe',name],undefined,true).status===0;
 if(!exists)command(['secrets','create',name,'--replication-policy=automatic']);
 if(value!==undefined)command(['secrets','versions','add',name,'--data-file=-'],value);
 command(['secrets','add-iam-policy-binding',name,`--member=serviceAccount:${runtime}`,'--role=roles/secretmanager.secretAccessor','--condition=None']);
}
const runtimeEnv={};const probes=[];
for(const [source,file,role,secretName] of [
 ['ff','../ff/.env','donations_ff_reader','donations-ff-database-url'],
 ['club','../club-glovox-v1/apps/club/.env.local','donations_club_reader','donations-club-database-url'],
]){
 const env=dotenv.parse(await fs.readFile(file));
 const sql=postgres(env.DATABASE_URL,{ssl:'require',max:1,onnotice:()=>{}});
 let connection;
 try{
  const roleExists=(await sql`SELECT 1 FROM pg_roles WHERE rolname=${role}`).length>0;
  if(roleExists){
   assert(command(['secrets','describe',secretName],undefined,true).status===0,'Existing role without managed secret; inspect before rotating');
   connection=command(['secrets','versions','access','latest',`--secret=${secretName}`]).stdout;
  }else{
   const password=randomBytes(32).toString('hex');
   await sql.unsafe(`CREATE ROLE ${role} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION`);
   await sql.unsafe(`ALTER ROLE ${role} SET default_transaction_read_only=on`);
   const url=new URL(env.DATABASE_URL);url.username=role;url.password=password;connection=url.toString();
   await secret(secretName,connection);
  }
  const viewSql=await fs.readFile(new URL(`${source}-views.sql`,import.meta.url),'utf8');
  const views=[...viewSql.matchAll(/VIEW public\.(donation_reporting_\w+)/g)].map(m=>m[1]);
  await sql.begin(async tx=>{
   await tx.unsafe(viewSql);
   for(const view of views){await tx.unsafe(`REVOKE ALL ON public.${view} FROM PUBLIC`);await tx.unsafe(`GRANT SELECT ON public.${view} TO ${role}`);}
   await tx.unsafe(`GRANT USAGE ON SCHEMA public TO ${role}`);
  });
  await secret(secretName);
  const reader=postgres(connection,{ssl:'require',max:1,onnotice:()=>{}});
  try{
   const [probe]=await reader`SELECT has_table_privilege(current_user,'public."User"','SELECT') raw_users_read, has_table_privilege(current_user,'public."User"','UPDATE') users_write`;
   assert.equal(probe.raw_users_read,false);assert.equal(probe.users_write,false);
   const [count]=await reader`SELECT COUNT(*)::int n FROM donation_reporting_events`;
   assert(count.n>0);probes.push({source,event_count:count.n,...probe});
  }finally{await reader.end({timeout:2});}
 }finally{await sql.end({timeout:2});}
 runtimeEnv[`${source.toUpperCase()}_DATABASE_URL`]=connection;
}
const app=dotenv.parse(await fs.readFile('.env.local'));
runtimeEnv.MERCADOPAGO_ACCESS_TOKEN=app.MERCADOPAGO_ACCESS_TOKEN;
const mpExists=command(['secrets','describe','donations-mercadopago-token'],undefined,true).status===0;
await secret('donations-mercadopago-token',mpExists?undefined:app.MERCADOPAGO_ACCESS_TOKEN);
await fs.writeFile(`${dir}/runtime.env`,Object.entries(runtimeEnv).map(([k,v])=>`${k}=${JSON.stringify(v)}`).join('\n')+'\n',{mode:0o600});
await fs.writeFile(`${dir}/provision-receipt.json`,JSON.stringify({runtime,scheduler,staging_dataset:'donation_ingestion',probes,created_at:new Date().toISOString()},null,2),{mode:0o600});
console.log(JSON.stringify({runtime,scheduler,probes,credentials_logged:false}));

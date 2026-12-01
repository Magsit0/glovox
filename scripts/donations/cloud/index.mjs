import functions from '@google-cloud/functions-framework';
import fs from 'node:fs/promises';
import { collect, apply } from './backfill.mjs';

let running=false;
functions.http('main',async(req,res)=>{
  if(req.method!=='POST')return res.status(405).send('POST required');
  if(running)return res.status(409).json({status:'busy'});
  running=true;let directory;
  try{
    directory=await collect({incremental:true});
    const result=await apply(directory);
    console.log(JSON.stringify({severity:'INFO',stage:'donation_sync_complete',run_id:result.run_id,payment_count:result.payment_count}));
    res.status(200).json({status:'published',...result});
  }catch(error){
    console.error(JSON.stringify({severity:'ERROR',stage:'donation_sync_failed',error_type:error.name,code:error.code??null,
      check:error.name==='AssertionError'?error.message:undefined}));
    res.status(500).json({status:'failed',error_type:error.name});
  }finally{
    running=false;
    if(directory)await fs.rm(directory,{recursive:true,force:true});
  }
});

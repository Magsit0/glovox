import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const source=fileURLToPath(new URL('../',import.meta.url));
const target=path.resolve('.cache/donation-backfill/cloud-source');
await fs.mkdir(target,{recursive:true,mode:0o700});
const files={'core.mjs':'core.mjs','recovery.mjs':'recovery.mjs','backfill.mjs':'backfill.mjs',
  'index.mjs':'cloud/index.mjs','package.json':'cloud/package.json','package-lock.json':'cloud/package-lock.json'};
for(const [dest,origin] of Object.entries(files))await fs.copyFile(path.join(source,origin),path.join(target,dest));
await fs.writeFile(path.join(target,'.gcloudignore'),'.git\nnode_modules\n.env*\n*.log\n');
for(const name of await fs.readdir(target))if(![...Object.keys(files),'.gcloudignore','node_modules'].includes(name))throw Error('Unexpected cloud package input');
console.log(target);

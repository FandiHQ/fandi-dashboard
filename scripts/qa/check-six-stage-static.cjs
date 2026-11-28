'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const repo=path.resolve(__dirname,'../..');
const deps='F:/Development/FANDI/staging-refresh-20261005/dashboard/node_modules';
const evidence=fs.realpathSync(process.env.FANDI_QA_EVIDENCE_DIR);
assert(evidence.replaceAll('\\','/').startsWith('F:/Development/FANDI/laboratorio/reports/'));
const snapshot=path.join(evidence,`dashboard-static-${Date.now()}`);
fs.mkdirSync(snapshot);
for(const item of ['src','messages','next.config.ts','next-env.d.ts','tsconfig.json','eslint.config.mjs','package.json']){
 const source=path.join(repo,item);if(fs.existsSync(source))fs.cpSync(source,path.join(snapshot,item),{recursive:true,errorOnExist:true,force:false});
}
fs.symlinkSync(deps,path.join(snapshot,'node_modules'),'junction');
const files=['src/components/layout/dashboard-header.tsx','src/app/(dashboard)/dashboard/events/[id]/layout.tsx','src/app/(dashboard)/dashboard/events/[id]/experiences/DynamicsView.tsx','src/app/layout.tsx','src/components/landing-v2/NavV2.tsx','src/components/landing-v2/LandingV2.tsx','src/components/landing-v2/CloseScene.tsx','src/components/landing/LandingLoader.tsx'];
const commands=[
 ['types',[path.join(deps,'typescript/bin/tsc'),'--noEmit','--incremental','false','--pretty','false']],
 ['lint',[path.join(deps,'eslint/bin/eslint.js'),...files,'--format','json']],
];
const results=[];
for(const [name,args] of commands){
 const r=spawnSync(process.execPath,args,{cwd:snapshot,timeout:180000,maxBuffer:10*1024*1024,encoding:'utf8',windowsHide:true});
 results.push({name,exitCode:r.status,error:r.error?.code,stdout:r.stdout,stderr:r.stderr});
 console.log(name+': '+r.status);
}
const output=path.join(evidence,`P13_STATIC_${Date.now()}.json`);
fs.writeFileSync(output,JSON.stringify({at:new Date().toISOString(),snapshot,files,results,productionTouched:false},null,2),{flag:'wx'});
console.log(output);if(results.some(r=>r.exitCode!==0))process.exitCode=1;

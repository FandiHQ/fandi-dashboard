'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');const {spawn}=require('node:child_process');
const repo=path.resolve(__dirname,'../..');
const deps='F:/Development/FANDI/staging-refresh-20261005/dashboard/node_modules';
const evidence=process.env.FANDI_QA_EVIDENCE_DIR?fs.realpathSync(process.env.FANDI_QA_EVIDENCE_DIR):path.resolve(repo,'../reports/qa-capacidad-2026-11-16/sequential/2026-11-20');
const fixtures=require('../../../fandi-api/test/identity-local/fixtures.cjs');
const pkg=JSON.parse(fs.readFileSync(path.join(repo,'package.json'),'utf8'));
assert.equal(JSON.parse(fs.readFileSync(path.join(deps,'next/package.json'),'utf8')).version,pkg.dependencies.next);
const snapshot=path.join(process.env.FANDI_QA_EVIDENCE_DIR?evidence:path.join(repo,'.qa-runtime'),`identity-${Date.now()}`);
assert(!fs.existsSync(snapshot));fs.mkdirSync(snapshot,{recursive:true});
// Explicit copy allowlist: no dotenv, .git, credentials, build caches or other checkouts.
for(const item of ['src','public','messages','assets','next.config.ts','package.json','pnpm-lock.yaml','tsconfig.json','postcss.config.mjs']){
 const source=path.join(repo,item);if(fs.existsSync(source))fs.cpSync(source,path.join(snapshot,item),{recursive:true,errorOnExist:true,force:false});}
fs.symlinkSync(deps,path.join(snapshot,'node_modules'),'junction');
if(path.parse(snapshot).root.toLowerCase()!==path.parse(deps).root.toLowerCase()) {
 fs.renameSync(path.join(snapshot,'next.config.ts'),path.join(snapshot,'qa-original-next.config.ts'));
 fs.writeFileSync(path.join(snapshot,'next.config.ts'),`import original from './qa-original-next.config';\nconst wrap = require(${JSON.stringify(path.join(__dirname,'cross-drive-webpack.cjs'))});\nexport default wrap(original);\n`,{flag:'wx'});
}
const manifest=[];
function hashTree(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
 if(entry.name==='node_modules')continue;const file=path.join(dir,entry.name);
 if(entry.isDirectory())hashTree(file);else{assert(!/^\.env/.test(entry.name));manifest.push({file:path.relative(snapshot,file),sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')});}}}
hashTree(snapshot);
fs.writeFileSync(path.join(evidence,`P04_DASHBOARD_SNAPSHOT_${process.pid}.json`),JSON.stringify({at:new Date().toISOString(),snapshot,dependencies:deps,next:pkg.dependencies.next,files:manifest,productionTouched:false},null,2),{flag:'wx'});
const env={...process.env};for(const key of Object.keys(env))if(/^(NEXT_|SUPABASE|DATABASE|TEST_DATABASE|PG|AWS|ONEPAY|TWILIO|REDIS|FIREBASE|GOOGLE|SENTRY|EXPO|EAS|SMTP|SHARE_CARD|NODE_OPTIONS|NODE_EXTRA_CA|HTTP_PROXY|HTTPS_PROXY|ALL_PROXY)/i.test(key))delete env[key];
Object.assign(env,{NODE_ENV:'development',NEXT_TELEMETRY_DISABLED:'1',NEXT_PUBLIC_SUPABASE_URL:fixtures.authUrl,NEXT_PUBLIC_SUPABASE_ANON_KEY:fixtures.anonKey,NEXT_PUBLIC_API_URL:'http://127.0.0.1:3001',NEXT_PUBLIC_WS_URL:'',NEXT_PUBLIC_WEB_APP_URL:'http://127.0.0.1:8081',NEXT_PUBLIC_DASHBOARD_URL:'http://127.0.0.1:3000',NEXT_FONT_GOOGLE_MOCKED_RESPONSES:path.join(__dirname,'font-responses.cjs'),NODE_OPTIONS:`--require=${path.join(__dirname,'server-guard.cjs')}`});
console.log(JSON.stringify({scope:'dashboard-local-identity-only',snapshot,url:'http://127.0.0.1:3000',autoCloseMinutes:25}));
const child=spawn(process.execPath,[path.join(deps,'next/dist/bin/next'),'dev',snapshot,'--webpack','--hostname','127.0.0.1','--port','3000'],{cwd:snapshot,env,stdio:'inherit',windowsHide:true,shell:false});
let closing=false;const deadline=setTimeout(close,25*60000);
function close(){if(closing)return;closing=true;clearTimeout(deadline);if(process.platform==='win32'&&child.pid&&child.exitCode===null)spawn('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true,shell:false});else child.kill();process.stdin.pause();}
child.on('error',()=>{process.exitCode=1;close();});child.on('exit',code=>{clearTimeout(deadline);process.exitCode=closing?0:(code??1);process.stdin.pause();});
process.stdin.on('data',data=>{if(String(data).trim()==='quit')close();});process.stdin.on('end',close);for(const sig of ['SIGINT','SIGTERM'])process.on(sig,close);

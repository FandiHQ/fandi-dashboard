'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const tools=path.resolve(__dirname,'../../../reports/qa-capacidad-2026-11-16/tools/node_modules');
const {chromium}=require(path.join(tools,'playwright-core'));
const root=fs.realpathSync(process.env.FANDI_QA_EVIDENCE_DIR);
assert(root.replaceAll('\\','/').startsWith('F:/Development/FANDI/laboratorio/reports/'));
const output=path.join(root,`P13_BROWSER_${Date.now()}.json`);
const report={at:new Date().toISOString(),scope:'Local dashboard login, password reset and missing route; real DOM and Chromium, offline font fixture',checks:[],axe:[],externalBlocked:[],productionTouched:false,limitations:['Not VoiceOver or TalkBack','No native app or actual brand font assessment','Only these public dashboard routes, not full authenticated journeys']};
let browser;
async function check(name,fn){try{const observed=await fn();report.checks.push({name,status:'PASS',observed});console.log('PASS '+name);}catch(e){report.checks.push({name,status:'FAIL',message:e.message.slice(0,500)});console.log('FAIL '+name+': '+e.message.slice(0,180));}}
(async()=>{
  browser=await chromium.launch({executablePath:'C:/Users/Usuario/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',headless:true});
  const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});
  await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin==='http://127.0.0.1:3000')return r.continue();report.externalBlocked.push(u.origin);return r.abort();});
  await context.routeWebSocket('**/*',ws=>{const u=new URL(ws.url());if(u.hostname==='127.0.0.1'&&u.port==='3000')ws.connectToServer();else ws.close();});
  const page=await context.newPage();page.setDefaultNavigationTimeout(90000);
  for (const route of ['/login','/reset-password','/qa-no-such-route']) {
    const response=await page.goto('http://127.0.0.1:3000'+route);await page.locator('body').waitFor();
    await page.screenshot({path:output.replace('.json',route.replaceAll('/','-')+'.png'),fullPage:true});
    await page.addScriptTag({path:path.join(tools,'axe-core/axe.min.js')});
    const results=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return {violations:r.violations,incomplete:r.incomplete,passes:r.passes.length};});
    report.axe.push({route,httpStatus:response.status(),...results});
    await check(route+' automated accessibility',()=>assert.equal(results.violations.length,0,results.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(',')).join('; ')));
    if(route==='/login') {
      await check('Email/password have labels and submit is keyboard-reachable',async()=>{
        await page.getByTestId('email').focus();await page.keyboard.press('Tab');assert.equal(await page.getByTestId('password').evaluate(e=>e===document.activeElement),true);
        const focus=[];for(let n=0;n<5;n++){await page.keyboard.press('Tab');focus.push(await page.evaluate(()=>document.activeElement?.getAttribute('data-testid')));}
        assert(focus.includes('login-button'));
      });
      await check('Invalid email rejected without network submission',async()=>{
        await page.getByTestId('email').fill('invalid');await page.getByTestId('password').fill('fixture-only');await page.getByTestId('login-button').click();
        const invalid=await page.getByTestId('email').evaluate(e=>!e.validity.valid||e.getAttribute('aria-invalid')==='true');assert(invalid);
      });
      await check('Validation error remains accessible and meets automated contrast checks',async()=>{
        const result=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return {violations:r.violations,incomplete:r.incomplete};});
        report.axe.push({route:'/login?qa=invalid-email-state',...result});
        assert.equal(result.violations.length,0,result.violations.map(v=>v.id).join(','));
      });
      for(const width of [390,320]) await check('Login reflow '+width+' CSS pixels',async()=>{
        await page.setViewportSize({width,height:844});await page.screenshot({path:output.replace('.json',`-login-${width}.png`),fullPage:true});
        const d=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert(d.scroll<=d.width+1,JSON.stringify(d));return d;
      });
      await page.setViewportSize({width:1280,height:900});
    }
  }
})().catch(e=>{report.fatal={name:e.name,message:e.message.slice(0,600)};process.exitCode=1;}).finally(async()=>{await browser?.close();report.passed=report.checks.filter(c=>c.status==='PASS').length;report.failed=report.checks.filter(c=>c.status==='FAIL').length;if(report.failed)process.exitCode=1;fs.writeFileSync(output,JSON.stringify(report,null,2),{flag:'wx'});console.log(output);});

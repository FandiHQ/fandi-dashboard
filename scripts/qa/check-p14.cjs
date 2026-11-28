'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const tools=path.resolve(__dirname,'../../../reports/qa-capacidad-2026-11-16/tools/node_modules');
const {chromium}=require(path.join(tools,'playwright-core'));
const root=fs.realpathSync(process.env.FANDI_QA_EVIDENCE_DIR);
assert(root.replaceAll('\\','/').startsWith('F:/Development/FANDI/laboratorio/reports/'));
const file=path.join(root,`P14_PUBLIC_${Date.now()}.json`),origin='http://127.0.0.1:3000';
const report={at:new Date().toISOString(),checks:[],pages:[],externalBlocked:[],productionTouched:false,limitations:['Local snapshot with fixture fonts','External link destinations not contacted','Not a performance or native-device certification']};
let browser,ctx;
async function check(name,fn){try{const observed=await fn();report.checks.push({name,status:'PASS',observed});console.log('PASS '+name);}catch(e){report.checks.push({name,status:'FAIL',message:e.message.slice(0,500)});console.log('FAIL '+name+': '+e.message.slice(0,250));}}
(async()=>{
 browser=await chromium.launch({executablePath:'C:/Users/Usuario/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',headless:true});
 ctx=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin&&['GET','HEAD'].includes(r.request().method()))return r.continue();report.externalBlocked.push({origin:u.origin,method:r.request().method()});return r.abort();});
 await ctx.routeWebSocket('**/*',ws=>{const u=new URL(ws.url());if(u.hostname==='127.0.0.1'&&u.port==='3000')ws.connectToServer();else ws.close();});
 const page=await ctx.newPage();page.setDefaultNavigationTimeout(90000);
 for(const route of ['/','/terminos','/privacidad','/datos-personales','/eliminar-cuenta','/login','/qa-missing-p14']){
  const res=await page.goto(origin+route);await page.locator('body').waitFor();
  const info=await page.evaluate(()=>({title:document.title,description:document.querySelector('meta[name="description"]')?.content,robots:document.querySelector('meta[name="robots"]')?.content,lang:document.documentElement.lang,canonical:document.querySelector('link[rel="canonical"]')?.href,ogImage:document.querySelector('meta[property="og:image"]')?.content,ogWidth:document.querySelector('meta[property="og:image:width"]')?.content,ogHeight:document.querySelector('meta[property="og:image:height"]')?.content,icon:document.querySelector('link[rel="icon"]')?.href,links:[...document.querySelectorAll('a[href]')].map(a=>({text:a.textContent.trim().slice(0,80),href:a.getAttribute('href')})),unlabeledImages:[...document.images].filter(i=>!i.hasAttribute('alt')).map(i=>i.src)}));
  report.pages.push({route,status:res.status(),...info});
  await check(route+' HTTP status',()=>assert.equal(res.status(),route==='/qa-missing-p14'?404:200));
  await check(route+' title, description and language',()=>{assert(info.title?.trim());assert(info.description?.trim());assert(info.lang?.startsWith('es'));});
  await check(route+' all images have alt attributes',()=>assert.deepEqual(info.unlabeledImages,[]));
  if(route==='/'){
   await check('landing logos declare responsive download sizes',async()=>{const logos=await page.locator('img[src*="fandi-logo"]').evaluateAll(nodes=>nodes.map(i=>({sizes:i.sizes,srcset:i.srcset,currentSrc:i.currentSrc,naturalWidth:i.naturalWidth})));assert(logos.length>0);for(const logo of logos){assert(logo.sizes);assert(logo.srcset);if(logo.naturalWidth)assert(logo.naturalWidth<=640,'Oversized initial logo '+logo.naturalWidth);}return logos;});
   await page.screenshot({path:file.replace('.json','-desktop.png'),fullPage:true});
   await page.setViewportSize({width:390,height:844});await page.screenshot({path:file.replace('.json','-mobile.png'),fullPage:true});
   await page.screenshot({path:file.replace('.json','-mobile-viewport.png'),fullPage:false});
   await check('landing mobile has no horizontal overflow',async()=>{const s=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert(s.scroll<=s.width+1,JSON.stringify(s));return s;});
   await page.setViewportSize({width:1440,height:900});
   await check('favicon responds with image content',async()=>{assert(info.icon);const u=new URL(info.icon);assert.equal(u.origin,origin);const r=await ctx.request.get(u.href);assert.equal(r.status(),200);assert.match(r.headers()['content-type'],/image/);});
  }
  if(['/', '/login'].includes(route))await check(route+' OpenGraph dimensions match the actual image',async()=>{const u=new URL(info.ogImage);assert.equal(u.hostname,'fandi.app');const r=await ctx.request.get(origin+u.pathname);assert.equal(r.status(),200);const b=await r.body();const size=await page.evaluate(async({data,type})=>{const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type}));const size={width:bitmap.width,height:bitmap.height};bitmap.close();return size;},{data:b.toString('base64'),type:r.headers()['content-type']});assert.equal(Number(info.ogWidth),size.width);assert.equal(Number(info.ogHeight),size.height);return size;});
 }
 const sitemap=await ctx.request.get(origin+'/sitemap.xml');await check('sitemap is available and only lists public pages',async()=>{assert.equal(sitemap.status(),200);const text=await sitemap.text();for(const p of ['/terminos','/privacidad','/datos-personales','/eliminar-cuenta'])assert(text.includes('https://fandi.app'+p));assert(!/\/dashboard|\/login/.test(text));});
 const robots=await ctx.request.get(origin+'/robots.txt');await check('robots excludes private surfaces and advertises sitemap',async()=>{assert.equal(robots.status(),200);const text=await robots.text();for(const p of ['/dashboard/','/login','/staff','/invite/','/api/'])assert(text.includes('Disallow: '+p));assert(text.includes('https://fandi.app/sitemap.xml'));});
 const internal=new Set();for(const p of report.pages)for(const l of p.links){if(!l.href||l.href.startsWith('#')||/^(mailto|tel):/.test(l.href))continue;let u;try{u=new URL(l.href,origin);}catch{continue;}if([origin,'https://fandi.app'].includes(u.origin)&&!/^\/(dashboard|api|invite|staff)(\/|$)/.test(u.pathname))internal.add(u.pathname);}
 assert(internal.size<=30,'Unexpected crawl expansion');
 for(const pathname of internal)await check('public internal link '+pathname,async()=>{const r=await ctx.request.get(origin+pathname,{maxRedirects:0});assert(r.status()<400,'HTTP '+r.status());if(r.status()>=300){const loc=new URL(r.headers().location,origin);assert.equal(loc.origin,origin,'External redirect not followed');}return {status:r.status()};});
})().catch(e=>{report.fatal={message:e.message.slice(0,600)};process.exitCode=1;}).finally(async()=>{await browser?.close();report.passed=report.checks.filter(c=>c.status==='PASS').length;report.failed=report.checks.filter(c=>c.status==='FAIL').length;if(report.failed||report.fatal)process.exitCode=1;fs.writeFileSync(file,JSON.stringify(report,null,2),{flag:'wx'});console.log(file);});

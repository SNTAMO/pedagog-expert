'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
const {chromium}=require('playwright-core');
const host='https://pedagog-expert.ru', id='115496157';
const revision='49f0b8c7e7e0cb7d78893d85db660632dc0cd00f';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/metrika-20261225-49f0b8c');
const folder='metrika-evidence';
fs.mkdirSync(folder,{recursive:true});
const goals=['form_open','phone_click','email_click'];
const out={revision,counter:id,checks:[],requests:[],blocked:[],leads:0,errors:[],ok:false};
function passed(msg){out.checks.push(msg); console.log('PASS '+msg)}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(test,msg,ms=22000){
 const t=Date.now();while(Date.now()-t<ms){if(test())return;await wait(150)}
 if(!test())throw Error(msg);
}
async function get(path){
 for(let i=0;i<3;i++)try{
   const r=await fetch(host+path,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
   assert.equal(r.status,200);return await r.text();
 }catch{await wait(1300)}
 throw Error('Cannot fetch '+path);
}
function eventOf(r){
 const u=new URL(r.url());
 if(!/(^|\.)(yandex\.(ru|com|net|by|kz|uz|com\.tr)|yastatic\.net|ya\.ru|yandexadexchange\.net)$/.test(u.hostname))return;
 let type='service';
 const body=r.postData()||'';
 const payload=u.href+' '+body;
 let decoded=payload;
 for(let i=0;i<2;i++){try{decoded=decodeURIComponent(decoded)}catch{break}}
 if(u.pathname==='/metrika/tag.js')type=u.searchParams.get('id')===id?'tag':'unknown-tag';
 if(u.pathname.includes('/watch/'+id)){
   let page=u.searchParams.get('page-url')||new URLSearchParams(body).get('page-url')||'';
   const goal=goals.find(g=>decoded.includes(g));
   type=goal || (page.includes('goal://')?'other-goal':page.startsWith(host+'/')?'view':'watch');
 }
 return {type,host:u.hostname,method:r.method(),status:null,
   sensitive:/@pedagog-expert\.ru|74991112878|mailto:|tel:\+|PRIVATE_STUB/.test(decoded)};
}
const success=name=>out.requests.some(x=>x.type===name&&x.status>=200&&x.status<300);
let step='start',browser;
(async()=>{
 step='check production revision';
 assert.equal((await get('/deployment-revision.txt')).trim(),revision);
 assert.match(await get('/robots.txt'),/^Disallow:\s*\/\s*$/m);
 passed('revision and robots Disallow /');
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
 const requests=new Map();
 ctx.on('request',r=>{
   const u=new URL(r.url());
   if(u.origin===host&&u.pathname==='/api/lead')out.leads++;
   const row=eventOf(r);if(!row)return;
   row.stage=step;requests.set(r,row);out.requests.push(row)
 });
 ctx.on('response',r=>{
   const row=requests.get(r.request());
   if(row)row.status=r.status();
 });
 ctx.on('requestfailed',r=>{
   const row=requests.get(r);if(row)row.failure=(r.failure()?.errorText||'failed').split(' ')[0].slice(0,65);
 });
 // Let clicks reach the real site listeners. Never launch phone/mail apps or submit a form.
 await ctx.addInitScript(()=>{
   document.addEventListener('click',e=>{if(e.target.closest('a[href^="tel:"],a[href^="mailto:"]'))e.preventDefault()},true);
   document.addEventListener('submit',e=>e.preventDefault(),true)
 });
 const p=await ctx.newPage();
 p.setDefaultTimeout(13000);
 p.on('pageerror',e=>out.errors.push(e.name));
 const settings=p.getByRole('button',{name:'Настройки cookie',exact:true});
 const panel=p.locator('#analytics-choice');
 const choose=async(name)=>panel.getByRole('button',{name,exact:true}).click();
 const snap=name=>p.screenshot({path:folder+'/'+name+'.png'});
 const visit=async path=>{
   const res=await p.goto(host+path,{waitUntil:'domcontentloaded',timeout:35000});
   assert.equal(res.status(),200);assert.match(res.headers()['x-robots-tag']||'',/noindex/);
   assert.match(await p.locator('meta[name="robots"]').first().getAttribute('content')||'',/noindex/);
   await p.locator('[data-consent-counter=live]').waitFor({state:'attached'});
   await settings.waitFor();await p.evaluate(()=>document.fonts.ready);
 };
 async function form(variant){
   await p.locator('[data-inquiry-trigger="'+variant+'"]').first().click();
   await p.locator('#inquiry-dialog[open]').waitFor();
   await p.getByRole('button',{name:'Закрыть форму'}).click()
 }
 const clickContact=async proto=>p.locator('[data-inquiry] a[href^="'+proto+':"]').first().click();
 async function quiet(){
   await wait(1100);assert.equal(out.requests.length,0);
   assert.equal(await p.evaluate(()=>typeof window.ym),'undefined');
   assert.equal((await ctx.cookies()).some(c=>c.name.startsWith('_ym_')),false)
 }
 step='before consent';await visit('/');await panel.waitFor();
 await panel.scrollIntoViewIfNeeded();await snap('cookie-390');
 const layout=await panel.evaluate(el=>{
   const [a,b]=Array.from(el.querySelectorAll('button:not([aria-label])')).map(x=>x.getBoundingClientRect());
   return a.bottom<=b.top&&a.width===b.width&&a.left===b.left&&document.documentElement.scrollWidth<=innerWidth;
 });
 assert.ok(layout);
 await form('hero');await quiet();passed('390px: noindex, cookie actions stacked, form before consent sends nothing');
 step='decline';await choose('Отказаться');await visit('/programmy');assert.ok(!await panel.isVisible());
 await form('link');await clickContact('tel');await clickContact('mailto');await quiet();
 passed('refusal persists, no Yandex requests/cookies on all three actions');
 step='consent';await settings.click();await choose('Разрешить');
 await until(()=>success('tag'),'no successful tag.js');
 await until(()=>success('view'),'no successful page view');
 await p.waitForFunction(id=>typeof window['yaCounter'+id]?.reachGoal==='function'||window.Ya?._metrika?.getCounters?.().some(x=>String(x.id)===id),id,{timeout:12000}).then(()=>out.counterObject=true,()=>out.counterObject=false);
 await wait(1000);
 assert.equal(out.requests.filter(x=>goals.includes(x.type)).length,0);
 passed('tag and page view HTTP 2xx for 115496157, no queued goals');
 for (const [i,fn] of [()=>form('link'),()=>clickContact('tel'),()=>clickContact('mailto')].entries()){
   const g=goals[i];step=g;await fn();
   await until(()=>success(g),'missing HTTP 2xx for '+g);
   assert.equal(out.requests.filter(x=>x.type===g&&x.status>=200&&x.status<300).length,1);
   passed('real click -> '+g+' -> successful Yandex response');
 }
 await wait(1200);
 const counts=()=>goals.map(g=>out.requests.filter(x=>x.type===g&&x.status>=200&&x.status<300).length);
 assert.deepEqual(counts(),[1,1,1]);
 step='withdrawal';await settings.click();await snap('settings-390');await choose('Отозвать согласие');
 await panel.waitFor({state:'hidden'});await wait(800);
 const n=out.requests.length;
 await form('link');await clickContact('tel');await clickContact('mailto');await wait(1800);
 assert.equal(out.requests.slice(n).filter(r=>[...goals,'view','tag'].includes(r.type)).length,0);
 step='reload after withdrawal';await visit('/programmy');await wait(1300);
 assert.ok(!await panel.isVisible());assert.equal(await p.evaluate(()=>typeof window.ym),'undefined');
 assert.deepEqual(counts(),[1,1,1]);assert.equal(out.leads,0);
 assert.equal(out.requests.some(r=>r.sensitive),false);
 passed('no new goals after withdrawal or reload, no lead, no contact details in payload');
 out.ok=true;
})().catch(e=>{
 console.error('Failed at '+step+' ('+e.name+') '+(e.message||'').split('\n')[0].replace(/https?:\/\/\S+/g,'[url]').slice(0,145));
 process.exitCode=1;
}).finally(async()=>{
 if(browser)await browser.close();
 fs.writeFileSync(folder+'/checks.json',JSON.stringify(out,null,2));
 console.log(JSON.stringify(out));
});

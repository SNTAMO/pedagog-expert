'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const base='https://pedagog-expert.ru', revision='e092af75c11951d4772b5836c1ce5d7cc6018b4e';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/phone-20261225-e092af7');
const folder='phone-check';
fs.mkdirSync(folder,{recursive:true});
const phone='+7 (495) 012-22-06', tel='tel:+74950122206';
const out={revision,phone,tel,pages:[],ok:false};let browser;
(async()=>{
 const marker=await fetch(base+'/deployment-revision.txt',{redirect:'error',signal:AbortSignal.timeout(22000)});
 assert.equal(marker.status,200);assert.equal((await marker.text()).trim(),revision);
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
 const p=await ctx.newPage();
 p.setDefaultTimeout(12000);
 let calls=0;
 await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==base||r.request().method()!=='GET'||u.pathname==='/api/lead'){
     if(u.hostname.startsWith('mc.yandex.')||u.pathname==='/api/lead')calls++;
     return r.abort()
   }
   return r.continue()
 });
 // Exercise the site's goal handler offline. No Yandex script, real calls, mail or form submission.
 await p.addInitScript(()=>{
   window.events=[];
   document.addEventListener('click',e=>{if(e.target.closest('a[href^="tel:"]'))e.preventDefault()},true);
   document.addEventListener('submit',e=>e.preventDefault(),true);
 });
 const choose=async name=>p.locator('#analytics-choice').getByRole('button',{name,exact:true}).click();
 for(const route of ['/kontakty','/','/programmy','/programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya','/politika','/soglasie']){
   const r=await p.goto(base+route,{waitUntil:'domcontentloaded',timeout:40000});
   assert.equal(r.status(),200);assert.match(r.headers()['x-robots-tag']||'',/noindex/i);
   assert.match(await p.locator('meta[name=robots]').first().getAttribute('content'),/noindex/i);
   await p.getByRole('button',{name:'Настройки cookie',exact:true}).waitFor();
   await p.evaluate(()=>document.fonts.ready);
   const html=await p.content();
   assert.ok(!/\+7\D{0,3}499\D{0,3}111\D{0,2}28\D{0,2}78/.test(html),'obsolete number on '+route);
   const visible=await p.locator('main').innerText();assert.ok(visible.includes(phone),'missing visible phone on '+route);
   const all=await p.locator('a[href^="tel:"]').evaluateAll(links=>links.map(x=>x.getAttribute('href')));
   for(const a of all)assert.equal(a,tel);
   const info=route==='/politika'||route==='/soglasie';
   if(!info)assert.ok(all.length>0);
   const data={route,visible:true,noindex:true,telLinks:all.length,oldNumber:false};
   out.pages.push(data); console.log('PASS',JSON.stringify(data));
   if(route==='/kontakty'){
     const link=p.locator('main a[href^="tel:"]').first();
     assert.equal((await link.innerText()).trim(),phone);
     await choose('Отказаться');
     await link.click();
     assert.equal(await p.evaluate(()=>typeof window.ym),'undefined');
     await p.evaluate(()=>{window.ym=(id,cmd,arg)=>{if(cmd==='hit')window.meterReady=true;if(cmd==='reachGoal')window.events.push([id,cmd,arg])}});
     await p.getByRole('button',{name:'Настройки cookie',exact:true}).click();
     await choose('Разрешить');
     await p.locator('#analytics-choice').waitFor({state:'hidden'});
     await p.waitForFunction(()=>window.meterReady===true);
     await link.click();
     assert.deepEqual(await p.evaluate(()=>window.events),[[115496157,'reachGoal','phone_click']]);
     out.phoneClickInBrowserWithMock=true;
     await p.screenshot({path:folder+'/contacts-390.png'});
     await p.getByRole('button',{name:'Настройки cookie',exact:true}).click();
     await choose('Отозвать согласие');
   }
   if(route.startsWith('/programmy/')){
     const a=p.locator('[data-inquiry] a[href^="tel:"]').first();
     await a.evaluate(x=>x.scrollIntoView({block:'center',behavior:'instant'}));
     assert.ok((await a.innerText()).includes(phone));
     const pos=await a.boundingBox();assert.ok(pos.x>=0&&pos.x+pos.width<=391);
     await p.screenshot({path:folder+'/course-390.png'});
   }
 }
 assert.equal(calls,0);out.trackingAndLeadRequests=calls;out.ok=true;
 console.log('PASS new phone, mobile tel links, noindex, phone_click with local stub, no real events');
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1})
.finally(async()=>{if(browser)await browser.close();fs.writeFileSync(folder+'/check.json',JSON.stringify(out,null,2))});

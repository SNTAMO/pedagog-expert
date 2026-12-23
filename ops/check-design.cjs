const rev='ee5083e33a5b922775aaf0fc820dc0dd1b7634f2';
const branch='audit/design-20261223-ee5083e';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright-core');
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/'+branch);
const base='https://pedagog-expert.ru',dir='mobile-design-evidence';
fs.mkdirSync(dir,{recursive:true});
const routes=[
 ['home','/','home'],['program','/programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya','program'],
 ['catalog','/programmy','catalog'],['math','/povyshenie-kvalifikacii/predmety/matematika','direction'],
 ['hub','/perepodgotovka','direction'],['speech','/programmy/logopediya','direction'],
 ['article','/blog/sistemno-deyatelnostnyy-podkhod-v-obuchenii','article'],
 ['blog','/blog','catalog'],['page2','/programmy/stranica/2','catalog'],
 ['policy','/politika'],['consent','/soglasie'],['contact','/spasibo']
];
const result={rev,base,items:[],outgoing:[],errors:[]};
const save=()=>fs.writeFileSync(dir+'/results.json',JSON.stringify(result,null,2));
async function retry(fn) {
 for (let i=0;i<4;i++) {
  try {return await fn()} catch(e){if(i===3)throw e;await new Promise(r=>setTimeout(r,1700*(i+1)))}
 }
}
const read=(path,expected=200)=>retry(async()=>{
 const r=await fetch(base+path,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
 assert.equal(r.status,expected,path);
 return r.text()
});
const confirmRevision=async()=>assert.equal((await read('/deployment-revision.txt')).trim(),rev);
const bad=/демонстрационн(?:ом режиме|ая форма)|форма проверена|данные никуда|заявка (?:принята|не отправлена)|локальн(?:ый просмотр|ом макете)/i;
async function design(p,name,row) {
 const state = await p.evaluate(async () => {
  const bg=el=>getComputedStyle(el).backgroundColor;
  const overflow=document.documentElement.scrollWidth-innerWidth;
  const main=document.querySelector('main');
  const btns=[...document.querySelectorAll('[data-inquiry-trigger],[data-inquiry] button[type=submit]')].filter(el=>el.getClientRects().length);
  const ctas=btns.map(el=>({kind:el.dataset.inquiryTrigger||'submit',bg:bg(el),color:getComputedStyle(el).color,h:el.getBoundingClientRect().height}));
  const hero=main.querySelector('.ped-hero-grid>.ped-photo');
  const heading=main.querySelector('.ped-hero h1 span');
  const options=[...main.querySelectorAll('.ped-hero-options a')].map(el=>el.getBoundingClientRect());
  const search=main.querySelector('.ped-search-form .ped-button');
  await Promise.all([...main.querySelectorAll('img')].filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>i.decode()));
  return {overflow,ctas,heading:heading&&getComputedStyle(heading).backgroundImage,search:search&&bg(search),
   panel:bg(document.querySelector('[data-inquiry]')),menu:bg(document.querySelector('.ped-menu-toggle')),
   stacked:options.length===2&&options[1].top>=options[0].bottom&&options.every(i=>Math.abs(i.width-(innerWidth-40))<2),
   hero:hero&&[new URL(hero.currentSrc).pathname,hero.naturalWidth,hero.loading]};
 });
 row.design=state;
 assert.ok(state.overflow<=1);
 assert.equal(state.panel,'rgb(245, 246, 247)');
 assert.equal(state.menu,'rgb(255, 255, 255)');
 assert.ok(state.ctas.some(b=>b.kind==='submit'));
 for(const b of state.ctas){
  assert.ok(['rgb(214, 51, 31)','rgb(173, 34, 18)'].includes(b.bg));
  assert.equal(b.color,'rgb(255, 255, 255)');assert.ok(b.h>=44);
 }
 if(name==='home'){
  assert.match(state.hero[0],/^\/images\/hero-geometry-(640|960|1440)\.webp$/);
  assert.ok(state.hero[1]>0);assert.equal(state.hero[2],'eager');assert.equal(state.heading,'none');assert.ok(state.stacked);
 }
 if(['home','catalog'].includes(name))assert.equal(state.search,'rgb(237, 242, 246)');
}
async function fields(p,id,exercise) {
 const loc=n=>p.locator('#'+id+'-'+n);
 const phone=loc('phone'),check=loc('consent'),form=phone.locator('xpath=ancestor::form');
 const submit=form.locator('button[type=submit]');
 assert.equal(await form.getAttribute('method'),'dialog');
 assert.equal(await form.locator('input[name]').count(),0);
 assert.equal(await check.isChecked(),false);
 assert.ok(await form.locator('[href="/soglasie"]').isVisible());
 assert.ok(await form.locator('[href="/politika"]').isVisible());
 assert.doesNotMatch(await form.innerText(),bad);
 assert.ok(await submit.evaluate(el=>Math.abs(el.offsetWidth-el.form.clientWidth)<2));
 if(!exercise)return;
 await phone.fill('123');
 await submit.tap();
 await loc('phone-error').waitFor();
 await loc('consent-error').waitFor();
 await phone.fill('+7 (900) 000-00-00');
 await submit.tap();
 await loc('consent-error').waitFor();
 assert.equal(await loc('phone-error').count(),0);
 await check.check();
 await submit.tap();
 await loc('notice').locator('a[href="tel:+74991112878"]').waitFor();
 assert.equal(await phone.inputValue(),'');
 assert.equal(await check.isChecked(),false);
 assert.doesNotMatch(await form.innerText(),bad);
}
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
 try{
  await confirmRevision();result.revisionBefore=true;
  assert.match(await read('/robots.txt'),/^Disallow:\s*\/\s*$/mi);result.disallow=true;
  const lead=await read('/api/lead',503);
  assert.equal(JSON.parse(lead).ok,false);result.lead=503;
  result.assets=[];
  for (const size of [640,960,1440]){
   const url='/images/hero-geometry-'+size+'.webp';
   const bytes=await retry(async()=>{
    const r=await fetch(base+url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(25000)});
    assert.equal(r.status,200);assert.match(r.headers.get('content-type')||'',/image\/webp/i);
    const body=Buffer.from(await r.arrayBuffer());assert.ok(body.equals(fs.readFileSync('public'+url)),url);return body.length;
   });
   result.assets.push({size,bytes});
  }
  for(const width of [390,320,430]){
   const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width,height:width===320?710:844},locale:'ru-RU',deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
   await ctx.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin!==base || !['GET','HEAD'].includes(req.method()) || u.pathname.startsWith('/api/') || /9000000000|%2B7|%28900%29/i.test(u.search)){
     result.outgoing.push([u.origin===base?'site':'other',req.method(),req.resourceType()]);return r.abort()
    }
    if(req.headers()['next-router-prefetch'])return r.abort();
    return r.continue()
   });
   const p=await ctx.newPage();p.setDefaultTimeout(12000);
   let key='';
   p.on('pageerror',e=>result.errors.push([key,width,e.message.slice(0,138)]));
   for(const [name,path,kind] of routes){
    key=name;if(width!==390 && !['home','program','math','article','catalog','consent','policy'].includes(name))continue;
    const row={width,name,path};result.items.push(row);
    const shot=async(label)=>{if(width===390||['home','catalog','program'].includes(name))await p.screenshot({path:dir+'/'+width+'-'+name+'-'+label+'.png',animations:'disabled'})};
    try{
     await retry(async()=>{
      const res=await p.goto(base+path,{waitUntil:'domcontentloaded',timeout:36000});
      assert.equal(res.status(),200,path);assert.equal(p.url(),base+path);row.http=200;
      for(const v of [res.headers()['x-robots-tag'],await p.locator('meta[name=robots]').first().getAttribute('content')]){
       assert.match(v,/noindex/i);assert.match(v,/nofollow/i)
      }
      row.noindex=true;
      await p.evaluate(()=>document.fonts.ready);
      if(kind) await p.waitForFunction(()=>Object.keys(document.querySelector('[data-inquiry]')||{}).some(k=>k.startsWith('__reactProps')));
      await p.waitForTimeout(270);
     });
     const overflow=()=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     assert.ok(await overflow()<=1,'horizontal overflow');
     assert.doesNotMatch(await p.locator('main').innerText(),bad);
     if(!kind){
      if(name!=='contact')assert.ok(await p.locator('main a[href="mailto:info@snta.ru"]').count()>0);
      row.pass=true;continue
     }
     const panel=p.locator('[data-inquiry]');
     assert.equal(await panel.count(),1);assert.equal(await panel.getAttribute('data-inquiry'),kind);
     assert.equal(await p.locator('#zayavka').count(),1);
     if(['program','direction','article'].includes(kind)){
      const title=(await p.locator('h1').first().innerText()).replace(/\s+/g,' ');
      assert.ok((await panel.innerText()).replace(/\s+/g,' ').includes(title),'topic mismatch');
     }
     await design(p,name,row);
     await shot('top');
     if(name==='home'){
      const menu=p.locator('.ped-menu-toggle');
      await menu.tap();await p.locator('#main-navigation.is-open').waitFor();
      assert.ok(await overflow()<=1);
      await shot('menu');await menu.tap();await p.locator('#main-navigation.is-open').waitFor({state:'hidden'});
      row.menu=true;
     }
     const bar=p.locator('[data-inquiry-trigger=bar]');
     const trigger=p.locator('[data-inquiry-trigger]:visible').first();
     if(!await trigger.count() || name==='program')await bar.waitFor();
     if(name==='home'||name==='catalog')await p.waitForTimeout(200);
     await trigger.tap();
     const box=p.locator('dialog[open]');
     await box.waitFor();
     assert.ok(await box.evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1));
     await shot('dialog');await fields(p,'dialog',true);row.dialog=true;
     if(name==='program')await shot('phone');
     await box.locator('[aria-label="Закрыть форму"]').tap();
     await box.waitFor({state:'hidden'});
     if(name==='catalog'){
      const card=p.locator('.ped-program-card').first(),link=card.locator('.ped-program-link');
      await card.evaluate(e=>e.scrollIntoView({behavior:'instant',block:'start'}));
      await card.locator('img').evaluate(e=>e.decode());await p.waitForTimeout(220);
      assert.match(await link.getAttribute('href'),/^\/programmy\//);
      const detail=link.locator('.ped-button'),bg=()=>detail.evaluate(e=>getComputedStyle(e).backgroundColor);
      row.cardMetrics=await link.evaluate(el=>{
       const r=s=>el.querySelector(s).getBoundingClientRect();
       return {heading:r('.ped-card-heading').bottom,facts:r('.ped-course-facts').bottom,image:r('img').top};
      });
      assert.ok(row.cardMetrics.heading<=row.cardMetrics.image+1 && row.cardMetrics.facts<=row.cardMetrics.image+1);
      await p.mouse.move(2,2);await p.waitForTimeout(280);
      assert.equal(row.normal=await bg(),'rgb(255, 255, 255)');
      await shot('cards');
      // Bring the full control into reach above the fixed bar on short screens.
      await detail.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));
      await p.waitForTimeout(200);
      const buttonRect=await detail.boundingBox(),barRect=await bar.boundingBox();
      assert.ok(buttonRect.y>=0&&buttonRect.y+buttonRect.height<=(barRect?.y??p.viewportSize().height));
      assert.ok(await detail.evaluate(e=>{
       const r=e.getBoundingClientRect();
       return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')===e.closest('a');
      }));
      await detail.tap({trial:true,timeout:4000});
      await detail.hover();await p.waitForTimeout(280);
      assert.equal(row.hover=await bg(),'rgb(237, 242, 246)');
      await p.mouse.move(2,2);await p.waitForTimeout(280);
      assert.equal(await bg(),'rgb(255, 255, 255)');
      row.cards=true;await shot('detail');
     }
     if(['home','program','catalog','article'].includes(name)){
      await p.evaluate(()=>window.scrollTo({top:1000,behavior:'instant'}));
      await bar.waitFor();
      assert.ok(Math.abs((await bar.boundingBox()).width-width+40)<2);
      await bar.tap();await box.waitFor();await p.keyboard.press('Escape');row.sticky=true;
     }
     await panel.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
     await bar.waitFor({state:'hidden'});await p.waitForTimeout(130);
     assert.ok(await overflow()<=1);
     const links=panel.locator('a[href="tel:+74991112878"],a[href^="mailto:info@pedagog-expert.ru"]');
     assert.equal(await links.count(),2);
     assert.ok(await links.evaluateAll(([a,b])=>a.getBoundingClientRect().bottom<=b.getBoundingClientRect().top && [a,b].every(l=>Math.abs(l.clientWidth-l.parentElement.clientWidth)<4)));
     if(width===390||name==='program')await panel.screenshot({path:dir+'/'+width+'-'+name+'-form.png',animations:'disabled'});
     await fields(p,'inquiry',true);
     assert.equal(p.url(),base+path);row.inline=true;row.pass=true;
    }catch(e){row.error=e.message.slice(0,300);console.log(name,width,row.error);await shot('failed').catch(()=>{})}
    finally{save()}
   }
   await ctx.close();
  }
  await confirmRevision();result.revisionAfter=true;
  console.log('Checked',result.items.length,'passed',result.items.filter(t=>t.pass).length,'blocked requests',result.outgoing.length,'errors',result.errors.length);
  assert.ok(result.items.every(t=>t.pass));assert.equal(result.outgoing.length+result.errors.length,0);
 }finally{save();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

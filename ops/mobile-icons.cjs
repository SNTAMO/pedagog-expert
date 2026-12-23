'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const site=path.resolve(__dirname,'..'),dir=path.join(site,'site-icons-evidence');
const base='https://pedagog-expert.ru', rev='ec0431b34a568829165f37a82f473af1cbebbb1a';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/icons-20261223-ec0431b');
fs.mkdirSync(dir,{recursive:true});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function retry(action){
 for(let i=1;i<=3;i++){
  try{return await action()}catch(err){if(i===3)throw err;await wait(1500*i)}
 }
}
async function read(url){
 assert.ok(/^\/[a-z0-9.\/-]*$/.test(url)&&!url.includes('..')&&!url.includes('//'));
 return await retry(async()=>{
   const r=await fetch(base+url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(23000)});
   assert.equal(r.status,200,url+' HTTP '+r.status);
   const html=await r.text();
   if(url.startsWith('/programmy/'))assert.match(r.headers.get('x-robots-tag')||'',/\bnoindex\b/i);
   return html;
 });
}
async function revision(){
 assert.equal((await read('/deployment-revision.txt')).trim(),rev);
 assert.match(await read('/robots.txt'),/^Disallow:\s*\/\s*$/mi);
 console.log('Verified revision and robots.txt',rev);
}
const {chromium,devices}=require('playwright-core');
const browserPath='/usr/bin/google-chrome';
async function init(b,width) {
 const ctx=await b.newContext({...devices['Pixel 7'],viewport:{width,height:width===320?710:844},deviceScaleFactor:1,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[],blocked=[];
 await ctx.route('**/*',r=>{
  const req=r.request(),u=new URL(req.url());
  if(u.origin!==base||!['GET','HEAD'].includes(req.method())||u.pathname.startsWith('/api/')){
   blocked.push(req.method()+' '+u.pathname.slice(0,60));return r.abort();
  }
  return r.continue();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(15000);
 p.on('pageerror',err=>errors.push(err.message.slice(0,120)));
 return {p,ctx,errors,blocked};
}
const list={
 home:'/',catalog:'/programmy',math:'/programmy/pk-uchitel-matematiki',speech:'/programmy/pp-logopediya',
 program:'/programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya',
 direction:'/povyshenie-kvalifikacii/predmety/matematika',blog:'/blog',docs:'/dokumenty',about:'/o-proekte'
};
const expectedIds=[...fs.readFileSync('public/images/ped-icons.svg','utf8').matchAll(/<symbol id="([a-z]+)"/g)].map(m=>m[1]).sort();
const seen=new Set();
const log=[];
async function visit(p,key){
 await retry(async()=>{
  const r=await p.goto(base+list[key],{waitUntil:'domcontentloaded',timeout:33000});
  assert.equal(r.status(),200);
  assert.equal(new URL(r.url()).origin,base);
  assert.match(r.headers()['x-robots-tag']||'',/noindex/i);
  await p.locator('main h1').first().waitFor();
  await p.waitForFunction(()=>Object.keys(document.querySelector('.ped-menu-toggle')||{}).some(k=>k.startsWith('__reactProps')));
  if(['math','speech'].includes(key))await p.waitForFunction(()=>Object.keys(document.querySelector('[data-inquiry]')||{}).some(k=>k.startsWith('__reactProps')));
  await p.evaluate(()=>document.fonts.ready);
 });
}
async function iconReady(locator,name){
 const use=locator.locator('svg.ped-icon use');
 await use.waitFor();
 assert.equal(await use.getAttribute('href'),'/images/ped-icons.svg#'+name);
 assert.ok(await use.evaluate(node=>node.getBBox().width>0&&node.getBBox().height>0));
 seen.add(name);
}
(async()=>{
 await revision();
 const browser=await chromium.launch({executablePath:browserPath});
 try{
 for(const width of [390,320,430]){
  const {ctx,p,errors,blocked}=await init(browser,width);
  p.setDefaultTimeout(20000);
  const shot=async name=>await p.screenshot({path:path.join(dir,width+'-'+name+'.png'),animations:'disabled'});
  const partial=async (name,loc)=>{
   const target=p.locator(loc).first();
   await target.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await p.waitForTimeout(260);
   await target.screenshot({path:path.join(dir,width+'-'+name+'.png'),animations:'disabled'});
  };
  const routes=width===390?Object.keys(list):['home','catalog','math','speech'];
  for(const key of routes){
   console.log(width,key);
   await visit(p,key);
   const main=p.locator('main img').first();
   if(await main.count())await main.evaluate(i=>i.decode());
   const icons=p.locator('svg.ped-icon:visible');
   {
    await p.waitForFunction(()=>[...document.querySelectorAll('svg.ped-icon')].filter(s=>s.getClientRects().length).every(s=>s.querySelector('use')?.getBBox().width>0));
   }
   const stats=await icons.evaluateAll(els=>els.map(s=>{
    const u=s.querySelector('use'),b=u?.getBBox(),r=s.getBoundingClientRect();
    return {name:u?.getAttribute('href')?.split('#').pop(),width:r.width,height:r.height,ink:getComputedStyle(s).color,bbox:b&&[b.x,b.y,b.width,b.height].map(Math.round),aria:s.getAttribute('aria-hidden')};
   }));
   assert.ok(stats.length>0);
   for(const icon of stats){
    assert.ok(icon.width>0&&icon.height>0&&icon.aria==='true');
    const [x,y,w,h]=icon.bbox;
    assert.ok(x>=-1&&y>=-1&&x+w<=257&&y+h<=257&&w>130&&h>100,JSON.stringify(icon));
   }
   for(const i of stats)seen.add(i.name);
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert.ok(overflow<=1,'overflow '+key+' '+width);
   assert.match(await p.locator('meta[name="robots"]').first().getAttribute('content'),/noindex/);
   const row={width,key,url:base+list[key],overflow,icons:stats,noindex:true,status:200};log.push(row);
   if(key==='math'||key==='speech'||key==='home'||key==='program')await shot(key);
   if(key==='math'||key==='speech'){
    {
     const hero=p.locator('[data-program-hero]');
     const names=await hero.locator('svg.ped-icon use').evaluateAll(els=>els.map(e=>e.getAttribute('href').split('#').pop()));
     assert.deepEqual(names,[key==='math'?'book':'diploma','clock','clock','laptop','certificate','topics']);
     const button=p.locator('[data-inquiry-trigger="'+(width<=700?'bar':'program')+'"]');
     await button.tap();
     const modal=p.locator('dialog[open]');
     await modal.waitFor();
     assert.ok((await modal.innerText()).includes(await p.locator('h1').first().innerText()));
     await iconReady(modal.getByRole('button',{name:'Закрыть форму'}),'close');
     assert.ok(await modal.locator('use[href$="#topics"]').evaluate(node=>node.getBBox().width>0));
     if(width===390&&key==='math')await shot('form');
     await modal.getByRole('button',{name:'Закрыть форму'}).tap();
     await modal.waitFor({state:'hidden'});row.dialog=true;
    }
    await partial(key+'-facts','[data-program-hero] dl');
    if(key==='math'&&width===390){
     await partial('checklist','.ped-checklist');
     await partial('document','.ped-document');
    }
   }
   if(key==='home'){
    await partial('directions','.ped-directions');
    {
     const btn=p.locator('.ped-menu-toggle');
     await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
     await btn.tap();
     await p.locator('#main-navigation').waitFor();
     await iconReady(btn,'close');
     if(width===390)await shot('menu');
     await btn.tap();
     await p.locator('#main-navigation').waitFor({state:'hidden'});
     await iconReady(btn,'menu');
     row.menu=true;
    }
   }
   if(key==='catalog'&&width===390)await partial('card','.ped-program-card');
   if(key==='blog')await partial('types','.ped-type-grid');
   if(key==='docs')await partial('contact','.ped-contact-methods');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  await ctx.close();
 }
 assert.equal(log.length,17);
 assert.equal(log.filter(r=>r.menu).length,3);
 assert.equal(log.filter(r=>r.dialog).length,6);
 assert.deepEqual([...seen].sort(),expectedIds);
 console.log('Icons', [...seen].sort().join(','));
 await revision();
 }finally{
  await browser.close();
  fs.writeFileSync(path.join(dir,'metrics.json'),JSON.stringify(log,null,2));
  fs.writeFileSync(path.join(dir,'seen.json'),JSON.stringify([...seen].sort()));
 }
 console.log('Pages',log.length,'visible icons',log.flatMap(r=>r.icons).length,'dialogs',log.filter(r=>r.dialog).length);
})().catch(err=>{console.error(err.stack.slice(0,840));process.exitCode=1;});

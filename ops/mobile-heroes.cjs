'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const site=path.resolve(__dirname,'..'),dir=path.join(site,'course-hero-evidence');
const base='https://pedagog-expert.ru', rev='a8764df7f8988f68a827bea204ea5d0b4bd8b1e2';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/course-hero-20261223-a8764df');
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
const catalog=require(path.join(site,'data/programs.json'));
const photos=require(path.join(site,'src/components/course-photos.json'));
const tests={math:'pk-uchitel-matematiki',garden:'pp-vospitatel-doshkolnogo-uchrezhdeniya',speech:'pp-logopediya',short:'pk-logopediya',
 longest:catalog.slice().sort((a,b)=>b.title.length-a.title.length)[0].slug,
 variants:catalog.find(a=>a.hours.includes('/ от')).slug,unknown:catalog.find(a=>a.hours==='Уточняется').slug,
 lengthy:catalog.find(a=>a.title.length>90&&a.title.length<105).slug};
tests.unspecified=catalog.find(a=>a.topics.length===1).slug;
tests.wide=catalog.find(a=>a.title.startsWith('Использование современных дистанционных технологий')).slug;
assert.equal(new Set(Object.values(tests)).size,10);
const widths=[390,320,430];
const log=[];
(async()=>{
 await revision();
 const b=await chromium.launch({executablePath:browserPath});
 try{for(const width of widths){
  const {ctx,p,errors,blocked}=await init(b,width);
  for(const [key,slug] of Object.entries(tests)){
   console.log(width,key,slug);
   const data=catalog.find(a=>a.slug===slug);
   const response=await retry(async()=>{const res=await p.goto(base+'/programmy/'+slug,{waitUntil:'domcontentloaded',timeout:60000});
   assert.equal(res.status(),200);return res;});
   assert.match(await p.locator('meta[name=robots]').first().getAttribute('content'),/noindex/);assert.match(response.headers()['x-robots-tag']||'',/noindex/);
   const wrap=p.locator('[data-program-hero]');
   await wrap.waitFor({timeout:17000});
   await p.waitForFunction(()=>Object.keys(document.querySelector('[data-inquiry]')||{}).some(k=>k.startsWith('__reactProps')));
   await p.evaluate(()=>document.fonts.ready);
   await wrap.locator('img').evaluate(i=>i.decode());
   await p.waitForTimeout(140);
   const metrics=await wrap.evaluate(e=>{
    const h=e.querySelector('h1'),pic=e.querySelector('img'),btns=[...document.querySelectorAll('button[data-inquiry-trigger]')].filter(b=>b.getBoundingClientRect().height&&b.getBoundingClientRect().top<innerHeight&&b.getBoundingClientRect().bottom>0);
    const box=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)};
    return {over:document.documentElement.scrollWidth-innerWidth,h:box(h),img:box(pic),btns:btns.map(box),text:h.innerText,headingCount:document.querySelectorAll('h1').length,
    src:pic.getAttribute('src'),overflow:[...e.querySelectorAll('h1,dd,dt,p')].filter(n=>n.getBoundingClientRect().height&&n.scrollWidth>n.clientWidth+2).map(n=>n.tagName)}
   });
   assert.equal(metrics.text.replace(/\s+/g,' '),data.title.replace(/\s+/g,' '));assert.equal(metrics.headingCount,1);
   assert.equal(metrics.src,'/images/education/'+photos['/programmy/'+slug][0]+'.webp');
   assert.ok(metrics.over<=1&&!metrics.overflow.length,JSON.stringify([key,width,metrics.overflow]));
   assert.equal(metrics.btns.length,1,JSON.stringify([width,key,metrics.btns]));
   if(width<=700)assert.equal(metrics.btns[0][2],width-40);
   const row={width,key,slug,...metrics,status:response.status(),noindex:true};
   log.push(row);
   assert.ok(metrics.h[1]+metrics.h[3]<metrics.img[1]);
   assert.ok(metrics.btns[0][1]+metrics.btns[0][3]<=await p.evaluate(()=>innerHeight));
   await p.screenshot({path:path.join(dir,width+'-'+key+'.png'),animations:'disabled'});
   if(['math','unspecified'].includes(key)){
    const anchor=key==='math'?'#soderzhanie':'#postuplenie';
    const link=wrap.locator('a[href="'+anchor+'"]');
    await link.scrollIntoViewIfNeeded();await link.tap();
    await p.waitForFunction(id=>location.hash===id&&document.querySelector(id).getBoundingClientRect().top>=-1&&document.querySelector(id).getBoundingClientRect().top<100,anchor);
    row.anchor=anchor;
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(180);
   }
   if(['math','garden'].includes(key)){
    const label='bar';
    await p.locator('[data-inquiry-trigger="'+label+'"]').tap();
    const modal=p.locator('dialog[open]');
    await modal.waitFor();
    assert.ok((await modal.innerText()).includes(data.title));
    assert.equal(await p.locator('[data-inquiry-trigger="bar"]:visible').count(),0);
    if(width===390)await p.screenshot({path:path.join(dir,width+'-'+key+'-dialog.png'),animations:'disabled'});
    await modal.getByRole('button',{name:'Закрыть форму'}).tap();await modal.waitFor({state:'hidden'});
    await p.locator('#soderzhanie').scrollIntoViewIfNeeded();
    await p.locator('[data-inquiry-trigger="bar"]').waitFor();
    await p.locator('[data-inquiry="program"]').scrollIntoViewIfNeeded();
    await p.locator('[data-inquiry-trigger="bar"]').waitFor({state:'hidden'});
    row.dialogAndBar=true;
   }
  }
  console.log(width,log.length,errors.slice(0,2),blocked.slice(0,3));
  assert.ok(!errors.length&&!blocked.length);await ctx.close();
 }
 assert.equal(log.length,30);
 assert.equal(log.filter(r=>r.dialogAndBar).length,6);
 assert.equal(log.filter(r=>r.anchor).length,6);
 await revision();
 }finally{await b.close();fs.writeFileSync(path.join(dir,'metrics.json'),JSON.stringify(log,null,2))}
})().catch(e=>{console.error(e.stack.slice(0,490));process.exitCode=1});

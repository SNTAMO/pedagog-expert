'use strict';
const rev='5ec0a7cba4094584ddda1fbb44e2d0fed8b0dda0',branch='audit/photos-20261223-5ec0a7c';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium,devices}=require('playwright-core');
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/'+branch);
const base='https://pedagog-expert.ru',dir='course-photo-evidence';
const map=require('../src/components/course-photos.json');
const programs=require('../data/program-index.json').map(p=>'/programmy/'+p.slug);
const keys=Object.keys(map),sections=keys.filter(k=>!programs.includes(k));
const src=k=>'/images/education/'+map[k][0]+'.webp';
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const wait=t=>new Promise(r=>setTimeout(r,t));
assert.equal(programs.length,518);assert.equal(sections.length,70);
assert.equal(new Set(keys.map(src)).size,588);
fs.mkdirSync(dir,{recursive:true});
const report={rev,assets:0,bytes:0,pages:0,catalog:new Set(),sections:0,items:[],errors:[]};
function save(){
 fs.writeFileSync(dir+'/results.json',JSON.stringify({...report,catalog:report.catalog.size},null,2));
}
async function retry(action){
 for(let i=1;i<=3;i++){
  try{return await action()}catch(e){if(i===3)throw e;await wait(i*1600)}
 }
}
async function read(url,asset=false){
 return retry(async()=>{
  assert.ok(/^\/[a-z0-9./-]*$/.test(url)&&!url.includes('..')&&!url.includes('//'));
  const r=await fetch(base+url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(23000)});
  assert.equal(r.status,200,'HTTP '+r.status+' '+url);
  if(asset){
   assert.match(r.headers.get('content-type')||'',/image\/webp/i);
   const body=Buffer.from(await r.arrayBuffer());
   assert.ok(body.equals(fs.readFileSync('public'+url)),url+' bytes differ');
   return body;
  }
  return {body:await r.text(),tag:r.headers.get('x-robots-tag')};
 });
}
async function verifyRevision(){
 const v=(await read('/deployment-revision.txt')).body.trim();
 assert.equal(v,rev);return v;
}
async function batch(items,concurrency,operation){
 let counter=0;
 await Promise.all(Array.from({length:concurrency},async()=>{
  while(counter<items.length){
   const id=items[counter++];
   try{await operation(id)}catch(e){report.errors.push([id,String(e.message).slice(0,140)])}
   await wait(100);
  }
 }));
 save();
}
function noindex(tag){
 assert.match(tag||'',/\bnoindex\b/i);
 assert.match(tag||'',/\bnofollow\b/i);
}
async function staticPage(k){
 const {body,tag}=await read(k);
 noindex(tag);noindex(body.match(/<meta name="robots" content="([^"]+)"/i)?.[1]);
 const imgs=body.match(/<img\b[^>]+>/g)||[];
 if(map[k]){
  const head=imgs.filter(s=>s.includes('loading="eager"')&&s.includes('/images/education/'));
  assert.equal(head.length,1,k);
  assert.ok(head[0].includes('src="'+src(k)+'"'),k);
  report.sections++;
 }
 const links=[...body.matchAll(/<a\b[^>]*class="ped-program-link"[^>]*>[\s\S]*?<\/a>/g)];
 if(!map[k])assert.ok(links.length>0,k);
 for(const [link] of links){
  const href=link.match(/href="([^"]+)"/)[1];
  assert.ok(programs.includes(href)&&link.includes('src="'+src(href)+'"'),k+' '+href);
  if(!map[k])report.catalog.add(href);
 }
 report.pages++;
}
const list={
 catalog:'/programmy',garden:programs[0],math:'/povyshenie-kvalifikacii/predmety/matematika',
 speech:'/programmy/pk-logopediya',therapy:'/programmy/pp-logopediya',section:'/perepodgotovka/doshkolnoe',
 music:'/povyshenie-kvalifikacii/muzyka',chemistry:'/programmy/pk-uchitel-himii',
 hub:'/povyshenie-kvalifikacii',training:'/perepodgotovka',
 art:'/perepodgotovka/iskusstvo/izo',ovz:'/povyshenie-kvalifikacii/ovz',fgos:'/povyshenie-kvalifikacii/fgos'
};
async function browserCheck(){
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
 try{for(const width of [390,320,430]){
  const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width,height:width===320?710:844},deviceScaleFactor:1,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url());
   if(u.origin!==base||!['GET','HEAD'].includes(req.method())||u.pathname.startsWith('/api/'))return r.abort();
   return r.continue();
  });
  const p=await ctx.newPage();p.setDefaultTimeout(14000);
  p.on('pageerror',err=>report.errors.push([width,err.message.slice(0,120)]));
  for(const [name,k] of Object.entries(list)){
   if(width!==390&&!['catalog','garden','math','therapy','section'].includes(name))continue;
   const row={name,width,k};report.items.push(row);
   const shot=label=>p.screenshot({path:dir+'/'+width+'-'+name+'-'+label+'.png',animations:'disabled'});
   try{
    await retry(async()=>{
     const res=await p.goto(base+k,{waitUntil:'domcontentloaded',timeout:28000});
     assert.equal(res.status(),200);
     noindex(res.headers()['x-robots-tag']);noindex(await p.locator('meta[name=robots]').first().getAttribute('content'));
     await p.waitForFunction(()=>Object.keys(document.querySelector('[data-inquiry]')||{}).some(key=>key.startsWith('__reactProps')));
    });
    await p.evaluate(()=>document.fonts.ready);
    row.noindex=true;
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow');
    const head=p.locator('main img[src*="/images/education/"][loading=eager]').first();
    if(name!=='catalog'){
     await head.evaluate(async e=>{await e.decode()});
     assert.equal(await head.getAttribute('src'),src(k));
     assert.equal(await head.getAttribute('fetchpriority'),'high');
     assert.equal(await head.evaluate(e=>e.naturalWidth),map[k][1]);
     row.cover=src(k);
    }
    await p.waitForTimeout(200);await shot('top');
    const link=p.locator('.ped-program-link').first();
    if(['catalog','math','section'].includes(name)&&await link.count()){
     await link.evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
     const href=await link.getAttribute('href'),img=link.locator('img');
     const url=await img.getAttribute('src');
     assert.equal(url,src(href));
     assert.equal(await img.evaluate(async e=>{await e.decode();return e.naturalWidth}),map[href][1]);
     await p.waitForTimeout(250);await shot('cards');
     assert.ok(await link.evaluate(e=>e.querySelector('.ped-course-facts').getBoundingClientRect().bottom<=e.querySelector('img').getBoundingClientRect().top+1),'card order');
     row.card=href;
     if(name==='catalog'){
      await img.tap();await p.waitForURL(base+href);
      await head.evaluate(async e=>{await e.decode()});
      assert.equal(await head.getAttribute('src'),url);
      row.opened=href;
     }
    }
    row.ok=true;
   }catch(e){report.errors.push([name,width,e.message.slice(0,160)]);await shot('error').catch(()=>{})}
  }
  await ctx.close();save();
 }}finally{await browser.close()}
}
(async()=>{
 report.before=await verifyRevision();
 assert.match((await read('/robots.txt')).body,/^Disallow:\s*\/\s*$/mi);report.disallow=true;
 const pages=Array.from({length:Math.ceil(programs.length/24)},(_,i)=>i?'/programmy/stranica/'+(i+1):'/programmy');
 await batch([...pages,...sections],3,staticPage);
 console.log('HTML pages',report.pages,'programs',report.catalog.size,'section photos',report.sections);
 await batch(keys,4,async k=>{
  const b=await read(src(k),true);
  assert.ok(map[k][0].endsWith(digest(b).slice(0,8)));
  report.bytes+=b.length;report.assets++;
 });
 console.log('Exact WebP matches',report.assets,report.bytes);
 await browserCheck();
 report.after=await verifyRevision();
 save();
 console.log('Mobile checks',report.items.length,'issues',report.errors.length,report.errors.slice(0,4));
 assert.equal(report.errors.length,0);assert.equal(report.assets,588);
 assert.equal(report.catalog.size,518);assert.equal(report.sections,70);
 assert.equal(report.items.filter(r=>r.ok).length,23);
 assert.equal(report.items.filter(r=>r.opened).length,3);
})().catch(e=>{report.errors.push(['overall',e.message.slice(0,140)]);save();console.error(e.message.slice(0,160));process.exitCode=1});

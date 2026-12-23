'use strict';
const rev='2b8848e68fbe0035ef80a1701fa83fa7e1990480';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium,devices}=require('playwright-core');
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/editorial-20261223-2b8848e');
const base='https://pedagog-expert.ru',dir='editorial-evidence',prefix='/images/editorial/';
const list=["admission","about","documents","journal","psikhologo-pedagogicheskiy-konsilium-v-shkole","sistemno-deyatelnostnyy-podkhod-v-obuchenii"],[home,about,documents,journal,school,math]=list;
const report={rev,files:[],bytes:0,pages:[],errors:[]};
const pages=[
 ['admission','/',[home],''],
 ['about','/o-proekte',[about],about],
 ['documents','/dokumenty',[documents],documents],
 ['blog','/blog',[school,math],journal],
 ['school','/blog/'+school,[school],school],
 ['math','/blog/'+math,[math],math]
];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
fs.mkdirSync(dir,{recursive:true});
const save=()=>fs.writeFileSync(dir+'/results.json',JSON.stringify(report,null,2));
function blocked(value){
 assert.match(value||'',/\bnoindex\b/i);
 assert.match(value||'',/\bnofollow\b/i);
}
async function retry(fn){
 for(let n=0;n<3;n++)try{return await fn()}catch(e){if(n===2)throw e;await pause(1800*(n+1))}
}
async function get(url){
 assert.match(url,/^\/[a-z0-9.-]+(?:\/[a-z0-9.-]+)*$/);assert.ok(!url.includes('..'));
 return retry(async()=>{
  const res=await fetch(base+url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(25000)});
  assert.equal(res.status,200,url+' HTTP '+res.status);
  const body=Buffer.from(await res.arrayBuffer());
  if(url.endsWith('.webp'))assert.match(res.headers.get('content-type')||'',/image\/webp/i);
  return body
 });
}
async function revision(){const text=await get('/deployment-revision.txt');assert.equal(text.toString().trim(),rev);return rev}
async function visit(p,width,row){
 const [name,route,photos,og]=row;
 const response=await retry(async()=>{
  const r=await p.goto(base+route,{waitUntil:'domcontentloaded',timeout:33000});
  assert.equal(r.status(),200,route+' '+r.status());
  assert.equal(new URL(p.url()).origin,base);
  return r;
 });
 blocked(response.headers()['x-robots-tag']);
 blocked(await p.locator('meta[name="robots"]').first().getAttribute('content'));
 await p.waitForSelector('h1');
 await p.evaluate(()=>document.fonts.ready);
 const social=await p.locator('meta[property="og:image"]').first().getAttribute('content');
 const expected=og?prefix+og+'-1440.webp':'/images/hero-geometry-1440.webp';
 assert.equal(social,base+expected);
 assert.equal(await p.locator('a[href^="/preview/"], .ped-draft-chip').count(),0);
 const img=p.locator('img[src^="/images/editorial/"]');
 assert.equal(await img.count(),photos.length);
 const seen=[];
 for(let i=0;i<photos.length;i++){
  const item=img.nth(i);
  await item.scrollIntoViewIfNeeded();await item.evaluate(el=>el.decode());
  const d=await item.evaluate(e=>{
    const b=e.getBoundingClientRect();
    return {src:e.getAttribute('src'),file:new URL(e.currentSrc).pathname,alt:e.alt,natural:e.naturalWidth,x:b.x,y:b.y+scrollY,w:b.width,h:b.height,
     set:e.srcset.split(',').map(x=>x.trim().split(' ')[0]),link:e.closest('article')?.querySelector('a')?.getAttribute('href')}
  });
  const slug=d.src.slice('/images/editorial/'.length).replace(/-\d+\.webp$/,'');
  assert.ok(photos.includes(slug)&&!seen.some(x=>x.slug===slug));
  assert.deepEqual(d.set,[640,960,1440].map(w=>prefix+slug+'-'+w+'.webp'));
  assert.ok(d.set.includes(d.file)&&d.natural>0&&d.alt&&d.w>150&&d.h>90&&d.x>=-1&&d.x+d.w<=width+1);
  if(name==='blog')assert.equal(d.link,'/blog/'+slug);
  seen.push({...d,slug});
 }
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(name==='blog'){
  if(width<700)assert.ok(seen[1].y>=seen[0].y+seen[0].h);
  else assert.ok(Math.abs(seen[1].y-seen[0].y)<=1)
 }
 const target=name==='admission'?p.locator('.ped-entry-grid'):name==='blog'?p.locator('.ped-blog-grid').first():img.first();
 await target.evaluate(el=>scrollTo({top:Math.max(0,el.getBoundingClientRect().top+scrollY-70),behavior:'instant'}));
 await p.waitForTimeout(260);
 const shot=dir+'/'+width+'-'+name;
 await p.screenshot({path:shot+'.png',animations:'disabled'});
 if(name==='blog'||name==='admission')await target.screenshot({path:shot+'-block.png',animations:'disabled'});
 if(name==='blog'&&width===390){
  await p.locator('#blog-search').fill('консилиум');await p.locator('#blog-search').press('Enter');
  await p.waitForFunction(()=>document.querySelectorAll('.ped-blog-grid img').length===1);
  assert.equal(await p.locator('.ped-blog-grid img').first().getAttribute('src'),prefix+school+'-1440.webp');
  report.search=true
 }
 report.pages.push({name,width,route,noindex:true,social,photos:seen});
 console.log('Checked',width,route);
 save();
}
(async()=>{
 report.start=await revision();
 const robots=(await get('/robots.txt')).toString();
 assert.match(robots,/^Disallow:\s*\/\s*$/mi);report.robots=true;
 for(const s of list)for(const w of [640,960,1440]){
  const url=prefix+s+'-'+w+'.webp',body=await get(url);
  assert.ok(body.equals(fs.readFileSync('public'+url)),url+' differs from git');
  report.files.push({url,size:body.length,sha256:hash(body)});report.bytes+=body.length;
 }
 assert.equal(report.files.length,18);assert.equal(report.bytes,1943816);
 console.log('18 WebP files match commit, bytes',report.bytes);
 save();
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
 try{
  for(const width of [390,320,430,1440]){
   const ctx=await browser.newContext({...(width<700?devices['Pixel 7']:{}),viewport:{width,height:width===320?710:width===1440?940:844},deviceScaleFactor:1,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
   await ctx.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin!==base||!['GET','HEAD'].includes(req.method())||u.pathname.startsWith('/api/'))return r.abort();
    return r.continue();
   });
   const p=await ctx.newPage();p.setDefaultTimeout(15000);
   p.on('pageerror',err=>report.errors.push([width,err.message.slice(0,120)]));
   for(const row of pages){
    try{await visit(p,width,row)}catch(e){
     console.error('FAIL',width,row[0],e.stack.slice(0,420));
     report.errors.push([width,row[0],e.message.slice(0,210)]);
     save()
    }
   }
   await ctx.close();
  }
 }finally{await browser.close()}
 report.end=await revision();save();
 assert.equal(report.errors.length,0);assert.equal(report.pages.length,24);assert.ok(report.search);
 console.log('Verified',report.pages.length,'layouts, revision',rev);
})().catch(e=>{report.errors.push([e.message.slice(0,250)]);save();console.error(e.stack.slice(0,550));process.exitCode=1});

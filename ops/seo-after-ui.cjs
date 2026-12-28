const fs=require('node:fs'),assert=require('node:assert/strict');
const origin='https://pedagog-expert.ru', chrome='/usr/bin/google-chrome';
assert(process.env.GITHUB_ACTIONS==='true' && process.env.GITHUB_REPOSITORY==='SNTAMO/pedagog-expert');
const release=process.env.RELEASE;
async function revision(){
 const r=await fetch(origin+'/deployment-revision.txt',{redirect:'error',signal:AbortSignal.timeout(15000)});
 assert.equal(r.status,200);assert.equal((await r.text()).trim(),release);
}
fs.mkdirSync('final',{recursive:true});
const profiles={home:'/',catalog:'/programmy',course:'/programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya',hub:'/povyshenie-kvalifikacii/predmety',article:'/blog/sistemno-deyatelnostnyy-podkhod-v-obuchenii'};
const chromeArgs=['--disable-background-networking','--disable-sync','--no-first-run','--disable-quic','--disable-http2'];
const {chromium}=require('playwright-core');
const start=()=>chromium.launch({executablePath:chrome,headless:true,args:chromeArgs});
const blocked=[];
async function tab(b,w){
 const ctx=await b.newContext({viewport:{width:w,height:w<700?844:940},deviceScaleFactor:1,locale:'ru-RU',isMobile:w<700,hasTouch:w<700,serviceWorkers:'block'});
 await ctx.route('**/*',route=>{
  const r=route.request();
  if(r.method()==='GET'&&r.url().startsWith(origin+'/')&&!r.url().includes('/api/'))return route.continue();
  blocked.push(r.method());return route.abort()
 });
 const page=await ctx.newPage();page.setDefaultTimeout(22000);
 return page;
}
async function load(page,p){
 const res=await page.goto(origin+p,{waitUntil:'domcontentloaded',timeout:25000});
 assert.equal(res.status(),200);assert.match(res.headers()['x-robots-tag'],/noindex/);
 await page.waitForFunction(()=>document.getElementById('inquiry-phone')&&Object.keys(document.getElementById('inquiry-phone')).some(k=>k.startsWith('__reactProps')));
 await page.waitForTimeout(350);
}
const off=async p=>{const reject=p.getByRole('button',{name:'Отказаться',exact:true});if(await reject.isVisible())await reject.click();await p.waitForTimeout(220)};

(async()=>{
 await revision();
 const b=await start(),result=[],bugs=[];let verified=false;
 try{
 for(const w of [390,1440,320,768]){
  const p=await tab(b,w);
  p.on('pageerror',e=>bugs.push(e.message.slice(0,100)));
  p.on('response',r=>{if(r.status()>=400)bugs.push([new URL(r.url()).pathname,r.status()])});
  async function snap(name,selector,top=25){
   if(selector)await p.locator(selector).first().evaluate((e,offset)=>window.scrollTo({top:window.scrollY+e.getBoundingClientRect().top-offset,behavior:'instant'}),top);
   await p.waitForTimeout(500);
   await p.evaluate(()=>Promise.all([...document.images].filter(x=>x.getBoundingClientRect().top<innerHeight&&x.getBoundingClientRect().bottom>0).map(n=>n.decode().catch(()=>{}))));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,name+' overflow '+w);
   if(w===390||w===1440||name==='pages')await p.screenshot({path:'final/'+name+'-'+w+'.png'});
  }
  await load(p,profiles.catalog);await off(p);
  const nav=p.locator('.ped-page-jump');
  await snap('catalog','#catalog-results');
  await nav.locator('summary').click();
  await snap('pages','#catalog-results');
  assert.equal(await nav.locator('a').count(),21);
  const rects=await nav.locator('nav > *').evaluateAll(l=>l.map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
  if(w<700)assert.ok(rects.every(([x,y,z,h],i)=>z>w-92&&x===rects[0][0]&&h>=44&&(!i||y>=rects[i-1][1]+rects[i-1][3])));
  await nav.locator('a').last().click();await p.waitForURL(/\/programmy\/stranica\/22#catalog-results$/);
  await p.waitForFunction(()=>document.querySelector('.ped-page-jump summary')?.textContent.includes('22 из 22'));
  await p.waitForTimeout(750);await snap('last');
  assert.equal(await p.locator('.ped-catalog .ped-course-grid > *').count(),14);
  await nav.locator('summary').click();
  await nav.locator('a').first().click();await p.waitForURL(/\/programmy#catalog-results$/);
  await p.waitForFunction(()=>document.querySelector('.ped-page-jump summary')?.textContent.includes('1 из 22'));
  await load(p,'/programmy?type=pp');
  await p.waitForFunction(()=>document.querySelector('[aria-pressed=true]')?.textContent.includes('Переподготовка'));
  await nav.locator('summary').click();
  assert.equal(await nav.locator('a').count(),0);
  await nav.locator('button').first().click();
  await p.waitForURL(/type=pp&page=2/);assert.equal(await nav.getAttribute('open'),null);
  await p.goBack();await p.waitForFunction(()=>document.querySelector('.ped-page-jump summary')?.textContent.startsWith('Страница 1 '));
  if(w===390||w===1440){
   await load(p,'/blog');await snap('blog','.ped-category-links',90);
   assert.equal(await p.locator('.ped-category-links a').count(),2);
   assert.equal(await p.locator('.ped-blog-tabs').count(),1);
   await p.locator('#blog-search').fill('консилиум');await p.locator('#blog-search').press('Enter');
   await p.waitForSelector('.ped-blog-tabs button');
   await p.waitForFunction(()=>document.querySelectorAll('.ped-blog-grid article').length===1);
   await p.locator('.ped-blog-tabs button').filter({hasText:'Методика преподавания'}).click();
   await p.getByText('Сбросить поиск',{exact:true}).click();
   await p.locator('.ped-category-links a').first().click();
   await p.waitForURL(/\/blog\/kategoriya\//);
   await snap('category');
   for(const [name,uri] of Object.entries(profiles)){
    if(name==='catalog')continue;
    await load(p,uri);await snap(name);
    if(name==='article'){
      await snap('cta','.ped-inline-consult',105);
      await p.locator('.ped-inline-consult a').click();await p.waitForURL(/#zayavka$/);
      await p.waitForTimeout(1100);assert.ok(await p.locator('#inquiry-phone').isVisible());
      await snap('related','.related-articles',20);
      await p.locator('.related-articles a').first().click();await p.waitForURL(/konsilium-v-shkole$/);
      await snap('second','.ped-inline-consult',95);
    }
   }
  }
  result.push({width:w,jumps:21,last:14,filters:true,back:true});console.log(w,'ok');await p.context().close();
 }
 await revision();verified=true;
 }finally{fs.writeFileSync('final/ui.json',JSON.stringify({release,verified,result,bugs,blocked},null,2));await b.close()}
 assert.equal(blocked.length,0);assert.deepEqual(bugs,[])
})().catch(e=>{console.error(e.stack.slice(0,610));process.exitCode=1})

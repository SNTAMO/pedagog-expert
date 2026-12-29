const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=process.cwd();
const {chromium}=require(root+'/node_modules/playwright-core');
const origin='https://pedagog-expert.ru';
const expected=process.env.RELEASE;
assert(process.env.GITHUB_ACTIONS==='true' && process.env.GITHUB_REPOSITORY==='SNTAMO/pedagog-expert' && /^[a-f0-9]{40}$/.test(expected));
const out='mobile-results';fs.mkdirSync(out,{recursive:true});
const result={release:expected,rows:[],failures:[],attemptedPosts:0};
const save=()=>fs.writeFileSync(out+'/check.json',JSON.stringify(result,null,2));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const revision=()=>{
 const live=execFileSync('curl',['-fsS','--http1.1','--connect-timeout','8','--max-time','18','--retry','3','--retry-all-errors',origin+'/deployment-revision.txt'],{encoding:'utf8'}).trim();
 assert.equal(live,expected);
};
async function check(browser,width,height){
 const mobile=width<768;
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
 const files=new Set();
 await ctx.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url());
   if(req.method()==='GET'&&url.origin===origin&&!url.pathname.startsWith('/api/'))return r.continue();
   if(req.method()==='POST')result.attemptedPosts++;
   return r.abort();
 });
 const tab=await ctx.newPage();
 tab.setDefaultTimeout(11000);
 tab.on('response',res=>{const p=new URL(res.url()).pathname;if(/^\/images\/home-(geometry|book)\.svg$/.test(p)&&res.status()===200)files.add(p)});
 try{
  const response=await tab.goto(origin+'/',{waitUntil:'load',timeout:40000});
  assert.equal(response.status(),200);
  assert.match(response.headers()['x-robots-tag']||'',/noindex/i);
  assert.match(await tab.locator('meta[name="robots"]').first().getAttribute('content'),/noindex/i);
  const hero=tab.locator('.ped-hero');
  const consent=tab.locator('#home-cookie-slot #analytics-choice');
  await consent.waitFor({state:'visible'});
  await tab.evaluate(()=>document.fonts.ready);
  assert.equal(files.size,2,'hero illustrations');
  assert(await tab.evaluate(()=>{const style=s=>getComputedStyle(document.querySelector(s)),bg=s=>style(s).backgroundColor;
    return bg('.ped-hero')==='rgb(229, 235, 250)'&&bg('.ped-header')===bg('.ped-hero')&&bg('.ped-hero-actions button')==='rgb(214, 51, 31)'&&style('.ped-hero-options a').borderRadius==='8px'&&style('.ped-hero-actions button').borderRadius==='8px'&&style('.ped-hero-facts strong').color==='rgb(36, 70, 140)'&&style('.ped-hero-facts li+li').borderLeftWidth==='1px'&& !document.querySelector('.ped-hero-flower');
   }),'homepage palette');
  assert.equal(await tab.locator('h1').count(),1);
  assert.equal((await hero.locator('h1').textContent()).replace(/\s+/g,' '),'518 программ для педагогов');
  const text=await hero.textContent();
  for(const s of ['262','256','Сколково','ФИС ФРДО','13+ лет','24/7','дистанционно','Подобрать бесплатно','профессиональные цели'])assert(text.includes(s),'missing '+s);
  assert.equal(await tab.locator('.ped-header-phone').getAttribute('href'),'tel:+74950122206');
  const layout=async()=>{
   await consent.waitFor({state:'visible'});
   const boxes=await tab.locator('.ped-hero-actions a, .ped-hero-actions button').evaluateAll(es=>es.map(e=>{const b=e.getBoundingClientRect();return {x:b.x,w:b.width,y:b.top,h:b.height}}));
   assert.equal(boxes.length,3);
   for(const [i,b] of boxes.entries()){
     assert(b.h>=44&&b.x>=0&&b.x+b.w<=width+1,'touch targets');
     if(mobile && i) assert(Math.abs(b.x-boxes[0].x)<1&&Math.abs(b.w-boxes[0].w)<1&&b.y>=boxes[i-1].y+boxes[i-1].h+4,'button stacking');
   }
   const ok=await tab.evaluate(()=>{
     const bottom=document.querySelector('.ped-hero').getBoundingClientRect().bottom;
     const top=document.querySelector('#analytics-choice').getBoundingClientRect().top;
     return document.documentElement.scrollWidth<=innerWidth+1 && top>=bottom && !document.querySelector('.ped-application-bar').getClientRects().length;
   });
   assert(ok,'overflow, consent or floating bar');
  };
  await layout();
  const clipHeight=await hero.evaluate(e=>Math.ceil(e.getBoundingClientRect().bottom)+5);
  await tab.screenshot({path:out+'/home-'+width+'.png',fullPage:true,clip:{x:0,y:0,width,height:clipHeight}});
  const nav=tab.locator('.ped-hero-options a');
  const paths=['/povyshenie-kvalifikacii','/perepodgotovka'];
  for(const [i,url] of paths.entries())assert.equal(await nav.nth(i).getAttribute('href'),url);
  if(width===390){
   const menu=tab.locator('.ped-menu-toggle');
   await menu.click();await tab.locator('#main-navigation').waitFor({state:'visible'});
   await menu.click();await tab.locator('#main-navigation').waitFor({state:'hidden'});
   for(const [i,url] of paths.entries()){
    await nav.nth(i).click();
    await tab.waitForURL(origin+url,{waitUntil:'domcontentloaded',timeout:30000});
    await tab.locator('h1').filter({hasText:i===0?'Повышение квалификации для педагогов':'Профессиональная переподготовка для педагогов'}).waitFor({state:'visible',timeout:22000});
    await tab.goBack({waitUntil:'domcontentloaded'});
    await hero.waitFor({state:'visible'});await consent.waitFor({state:'visible'});
    await tab.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await layout();
   }
   await tab.screenshot({path:out+'/after-return.png'});
  }
  await hero.locator('[data-inquiry-trigger="hero"]').click();
  const form=tab.locator('#inquiry-dialog[open]');
  await form.locator('input[type="tel"]').waitFor({state:'visible'});
  if(width===390)await tab.screenshot({path:out+'/dialog.png'});
  await form.getByRole('button',{name:'Закрыть форму'}).click();
  await form.waitFor({state:'hidden'});
  return {width,height,status:response.status(),noindex:true,artwork:files.size,phone:true,form:true,consentBelowHero:true,buttons:true,paths,returnAndMenuChecked:width===390};
 }finally{await ctx.close()}
}
async function main(){
 let browser;
 try{
  revision();
  browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--disable-background-networking','--disable-sync','--no-first-run','--disable-quic','--disable-http2']});
  for(const [width,height] of [[390,844],[320,568],[1440,900]]){
   for(let n=1;n<=4;n++){
    try{const row=await check(browser,width,height);result.rows.push({...row,attempt:n});console.log('Passed',width,n);break}
    catch(e){console.log('Retry or failure',width,n,e.message.slice(0,190));if(n===4)result.failures.push({width,error:e.message.slice(0,190)});else await wait(1200)}
   }
   save();
  }
  revision();result.revisionConfirmed=true;assert.equal(result.attemptedPosts,0);assert.equal(result.rows.length,3);console.log('Passed homepage, artwork, program links, responsive buttons, menu, form, cookie placement, noindex. No leads sent.');
 }finally{save();if(browser)await browser.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,380));process.exitCode=1});

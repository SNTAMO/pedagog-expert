const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=process.cwd();
const {chromium}=require(root+'/node_modules/playwright-core');
const origin='https://pedagog-expert.ru';
const expected=process.env.RELEASE;
assert(process.env.GITHUB_ACTIONS==='true' && process.env.GITHUB_REPOSITORY==='SNTAMO/pedagog-expert' && /^[a-f0-9]{40}$/.test(expected));
const slugs=[
  "pk-metodika-raboty-instruktora-v-sfere-fizicheskoy-kultury-i-sporta",
  "pk-metodika-raboty-trenera-prepodavatelya-v-sfere-fizicheskoy-kultury-i-sporta",
  "pp-organizaciya-fizkulturno-ozdorovitelnoy-i-sportivno-massovoy-raboty-s-naseleniem-po-mestu-zhitelstva",
  "pk-pedagogika-i-metodika-dopolnitelnogo-obrazovaniya-fizkultura-i-sport",
  "pp-pedagogika-i-metodika-dopolnitelnogo-obrazovaniya-fizkultura-i-sport",
  "pp-pedagogika-i-metodika-prepodavaniya-fizicheskoy-kultury-v-usloviyah-realizacii-fgos",
  "pp-pedagogicheskoe-obrazovanie-instruktor-metodist-v-sfere-fizicheskoy-kultury-i-sporta",
  "pp-pedagogicheskoe-obrazovanie-prepodavatel-fizkultury-po-programmam-fgos",
  "pp-pedagogicheskoe-obrazovanie-prepodavatel-trener-po-fizicheskoy-kulture-i-sportu",
  "pp-pedagogicheskoe-obrazovanie-uchitel-po-fizicheskoy-kulture",
  "pp-teoriya-i-metodika-prepodavaniya-fizicheskoy-kultury",
  "pk-teoriya-i-metodika-fizicheskoy-kultury-i-sporta",
  "pp-fizicheskaya-kultura-i-sport-kvalifikaciya-trener",
  "pk-fizicheskaya-kultura-i-sport-trener-v-sfere-fizicheskoy-kultury-i-sporta",
  "pp-fizicheskoe-vospitanie-obuchayuschihsya-kvalifikaciya-trener-prepodavatel"
];
const programs=require(root+'/data/programs.json');
const list=slugs.map(slug=>programs.find(p=>p.slug===slug));
const out='mobile-results';fs.mkdirSync(out,{recursive:true});
const result={release:expected,rows:[],failures:[],attemptedPosts:0};
const save=()=>fs.writeFileSync(out+'/check.json',JSON.stringify(result,null,2));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const revision=()=>{
 const live=execFileSync('curl',['-fsS','--http1.1','--connect-timeout','8','--max-time','18','--retry','3','--retry-all-errors',origin+'/deployment-revision.txt'],{encoding:'utf8'}).trim();
 assert.equal(live,expected);
};
async function check(ctx,p,i){
 const tab=await ctx.newPage();
 try{
 tab.setDefaultTimeout(8500);
 const url=origin+'/programmy/'+p.slug;
 const response=await tab.goto(url,{waitUntil:'domcontentloaded',timeout:31000});
 assert.equal(response.status(),200);assert.equal(new URL(tab.url()).pathname,'/programmy/'+p.slug);
 assert.match(response.headers()['x-robots-tag'],/noindex/i);
 assert.match(await tab.locator('meta[name="robots"]').first().getAttribute('content'),/noindex/i);
 await tab.waitForFunction(()=>{const e=document.querySelector('[data-inquiry-trigger="bar"]');return e&&Object.keys(e).some(k=>k.startsWith('__reactProps'))});
 await tab.waitForFunction(()=>document.querySelector('[data-program-hero] img')?.naturalWidth>0,null,{timeout:17000});
 await tab.evaluate(()=>document.fonts.ready);
 const cookie=tab.locator('#analytics-choice').getByRole('button',{name:'Отказаться',exact:true});
 if(await cookie.isVisible())await cookie.click();
 await tab.waitForTimeout(260);
 const title=await tab.locator('h1').innerText();assert.equal(await tab.locator('h1').count(),1);
 assert(title.replace(/\s+/g,' ').includes(p.heading),'heading');
 const content=await tab.locator('main').textContent();
 for(const s of [p.title,p.overview,p.audience,...p.topics,...p.outcomes,...p.faq.flatMap(x=>[x.question,x.answer])])assert(content.includes(s),'content '+i);
 assert.equal(await tab.locator('#soderzhanie ol li').count(),10);
 assert.equal(await tab.locator('#rezultat li').count(),3);
 assert.equal(await tab.locator('#voprosy details').count(),2);
 const blocks=tab.locator('#soderzhanie .ped-curriculum details');
 assert.equal(await blocks.count(),10);
 const h=await blocks.locator('summary small').allTextContents();
 assert.deepEqual(h.map(s=>parseInt(s,10)),p.curriculum.map(x=>Number(x.hours)));
 assert.equal(h.reduce((s,x)=>s+parseInt(x,10),0)+p.controlHours,Number(p.hours));
 assert.equal(await tab.locator('#voprosy a').getAttribute('href'),'/programmy/'+p.compareWith);
 assert.equal(await tab.locator('header .ped-header-phone').getAttribute('href'),'tel:+74950122206');
 const bar=tab.locator('[data-inquiry-trigger="bar"]');
 await bar.waitFor({state:'visible'});
 const shot=out+'/'+String(i+1).padStart(2,'0');
 await tab.screenshot({path:shot+'-390.png',animations:'disabled'});
 await bar.click();
 await tab.locator('#inquiry-dialog[open] input[type=tel]').waitFor({state:'visible'});
 await tab.keyboard.press('Escape');
 await tab.locator('#inquiry-dialog[open]').waitFor({state:'detached'});
 await blocks.first().locator('summary').click();assert(await blocks.first().locator('ul').isVisible());
 const q=tab.locator('#voprosy details').first(); await q.locator('summary').click();
 assert(await q.locator('p').isVisible());
 if([0,3,5,12].includes(i))await tab.locator('#voprosy').screenshot({path:shot+'-faq.png'});
 for(const width of [390,320]){
   if(width===320)await tab.setViewportSize({width,height:720});
   await tab.evaluate(()=>{for(const e of document.querySelectorAll('details'))e.open=true});
   await tab.waitForTimeout(110);
   const fit=await tab.evaluate(()=>{
     const bad=[...document.querySelectorAll('h1,header .ped-header-phone,#o-programme p,#soderzhanie ol li,#soderzhanie summary,#rezultat li,#voprosy summary,#voprosy a')].filter(el=>{const r=el.getBoundingClientRect();return !r.width||r.left< -1||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+2});
     return {overflow:document.documentElement.scrollWidth>innerWidth+1,bad:bad.map(x=>x.tagName)};
   }); assert.deepEqual(fit,{overflow:false,bad:[]},'width '+width+': '+JSON.stringify(fit));
 }
 return {slug:p.slug,heading:p.heading,status:200,noindex:true,widths:[390,320],topics:10,hours:p.hours,faq:2,compareWith:p.compareWith,formOpens:true};
 }finally{await tab.close()}
}
async function main(){
 assert.equal(list.length,15);assert.equal(new Set(list.map(p=>p.heading)).size,15);let browser;
 try{
 revision();
 const args=['--disable-background-networking','--disable-sync','--no-first-run','--disable-quic','--disable-http2'];
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args,headless:true});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
 await ctx.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url());
   if(req.method()==='GET'&&url.origin===origin&&!url.pathname.startsWith('/api/'))return r.continue();
   if(url.pathname.startsWith('/api/')&&req.method()==='POST')result.attemptedPosts++;
   return r.abort();
 });
 for(const [i,p] of list.entries()){
  for(let n=1;n<=4;n++){
   try{const row=await check(ctx,p,i);result.rows.push({...row,attempt:n});console.log('Passed',i+1,p.heading);break}
   catch(e){console.log('Retry or failure',i+1,n,e.message.slice(0,160));if(n===4)result.failures.push({index:i+1,error:e.message.slice(0,180)});else await wait(1000)}
  }
  save();
 }
 revision();result.revisionConfirmed=true;assert.equal(result.attemptedPosts,0);assert.equal(result.rows.length,15);console.log('Passed 15 pages: 390 and 320 px, headings, topics, hours, FAQ, comparison, modal, noindex; no leads.');
 }finally{save();if(browser)await browser.close();}
}
main().catch(e=>{console.error(e.stack.slice(0,380));process.exitCode=1});

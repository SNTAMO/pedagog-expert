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

const {chromium}=require('playwright-core');
(async()=>{
 await revision();
 const b=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-quic','--disable-http2']})
 const samples=[];
 try{
 for(const width of [412,390]){
 const ctx=await b.newContext({viewport:{width,height:width===412?823:844},deviceScaleFactor:1.75,isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block'});
 await ctx.route('**/*',async route=>{
   const r=route.request();
   if(r.method()!=='GET'||!r.url().startsWith(origin+'/')||r.url().includes('/api/'))return route.abort();
   return route.continue()
 })
 const p=await ctx.newPage();
 const cdp=await ctx.newCDPSession(p);
 await cdp.send('Network.enable');
 await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:215000,uploadThroughput:84000});
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 await p.addInitScript(()=>{
    window.report={shifts:[],sizes:[]};
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.report.shifts.push({ms:e.startTime,value:e.value,sources:e.sources.map(s=>[s.node?.tagName,s.node?.className,s.previousRect.y,s.currentRect.y])})}).observe({type:'layout-shift',buffered:true});
    let prev;
    const tick=()=>{
      const h=document.getElementById('home-cookie-slot'),photo=document.querySelector('.ped-hero-grid>.ped-photo');
      if(h&&photo){
        const v=[h.childElementCount,h.offsetHeight,Math.round(photo.getBoundingClientRect().top)];
        if(JSON.stringify(v)!==prev){window.report.sizes.push({ms:performance.now(),values:v});prev=JSON.stringify(v)}
      }
      if(performance.now()<18000)requestAnimationFrame(tick)
    };requestAnimationFrame(tick);
 })
 for(const visit of ['first','return']){
   const res=await p.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:30000});
   assert.equal(res.status(),200);assert.match(res.headers()['x-robots-tag'],/noindex/i);
   await p.waitForFunction(()=>document.querySelector('#inquiry-phone')&&Object.keys(document.querySelector('#inquiry-phone')).some(k=>k.startsWith('__reactProps')));
   await p.waitForTimeout(1750);
   samples.push({width,visit,...await p.evaluate(()=>window.report)});
   fs.writeFileSync('final/trace.json',JSON.stringify({release,samples},null,1));
   await p.screenshot({path:'final/'+width+'-'+visit+'.png'});
   const decline=p.getByRole('button',{name:'Отказаться',exact:true});
   if(visit==='first'&&await decline.isVisible()){await decline.click();await p.waitForTimeout(600)}
 }
 await ctx.close()
 }
 await revision();fs.writeFileSync('final/trace.json',JSON.stringify({verified:true,release,samples},null,1))
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,150));process.exitCode=1})

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process')
const {chromium}=require('playwright-core')
assert(process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='SNTAMO/pedagog-expert')
const base='https://pedagog-expert.ru',chrome='/usr/bin/google-chrome',release=process.env.RELEASE
const profiles={home:'/',catalog:'/programmy',course:'/programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya',hub:'/povyshenie-kvalifikacii/predmety',article:'/blog/sistemno-deyatelnostnyy-podkhod-v-obuchenii'}
const dir=process.env.RUNNER_TEMP+'/perf/node_modules'
const out='seo-perf'
fs.mkdirSync(out,{recursive:true})
const data={release,profiles,vitals:[],lh:[],errors:[]}
function save(){fs.writeFileSync(out+'/results.json',JSON.stringify(data,null,2))}
async function confirm(){
 const r=await fetch(base+'/deployment-revision.txt',{redirect:'error',signal:AbortSignal.timeout(12000)})
 assert.equal(r.status,200);assert.equal((await r.text()).trim(),release)
}
async function lab(ctx,name,location,width,pass) {
 const p=await ctx.newPage()
 try{
   p.setDefaultTimeout(10500)
   const lib=fs.readFileSync(dir+'/web-vitals/dist/web-vitals.iife.js','utf8')
   await p.addInitScript({content:lib+'\n;globalThis.__vitals=webVitals;'})
   await p.addInitScript(()=>{
     document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true)
   })
   const r=await p.goto(base+location,{waitUntil:'domcontentloaded',timeout:20000})
   assert.equal(r.status(),200)
   assert.match(r.headers()['x-robots-tag']||'',/noindex/i)
   await p.evaluate(()=>{
      window.metrics={}
      if(window.__vitals){
        window.metrics.engine='web-vitals'
        for (const key of ['CLS','LCP','INP','TTFB','FCP']) window.__vitals['on'+key](v=>{window.metrics[key]=Number(v.value.toFixed(3))},{reportAllChanges:true})
      }else{
        window.metrics.engine='performance-observer'
        window.metrics.rawShifts=0
        new PerformanceObserver(list=>{for(const e of list.getEntries())window.metrics.LCP=e.startTime}).observe({type:'largest-contentful-paint',buffered:true})
        new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.metrics.rawShifts+=e.value}).observe({type:'layout-shift',buffered:true})
      }
      new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.interactionId)window.metrics.longestEventMs=Math.max(e.duration,window.metrics.longestEventMs||0)}).observe({type:'event',buffered:true,durationThreshold:16})
   })
   await p.waitForFunction(()=>document.querySelector('#inquiry-phone')&&Object.keys(document.querySelector('#inquiry-phone')).some(k=>k.startsWith('__reactProps')))
   await p.waitForTimeout(1100)
   const reject=p.getByRole('button',{name:'Отказаться',exact:true})
   if(await reject.isVisible())await reject.click()
   await p.waitForTimeout(250)
   const main=p.locator('[data-inquiry-trigger]:not([data-inquiry-trigger="bar"])').first()
   const bar=p.locator('[data-inquiry-trigger="bar"]').first()
   const btn=await main.isVisible()?main:bar
   if(await btn.isVisible()){
     await btn.click()
     await p.locator('#dialog-phone').waitFor()
     await p.keyboard.press('Escape')
   }
   const f=p.locator('#inquiry-phone')
   await f.click();await f.pressSequentially('9123456789',{delay:40})
   assert.equal(await f.inputValue(),'+7 (912) 345-67-89')
   await p.waitForTimeout(750)
   const results=await p.evaluate(()=>({...window.metrics,overflow:document.documentElement.scrollWidth-innerWidth,broken:Array.from(document.images).filter(i=>i.complete&&!i.naturalWidth).length,played:performance.getEntriesByType('navigation')[0].loadEventEnd}))
   data.vitals.push({name,width,pass,...results})
 }finally{await p.close()}
}
function runLH(name,location,mode,pass){
 const f=process.env.RUNNER_TEMP+'/lh-'+name+'-'+mode+pass+'.json'
 const cmd=[dir+'/lighthouse/cli/index.js',base+location,'--quiet','--only-categories=performance,seo','--output=json','--output-path='+f,'--chrome-flags=--headless --disable-dev-shm-usage --disable-quic --disable-http2 --no-sandbox','--max-wait-for-load=30000']
 if(mode==='desktop')cmd.push('--preset=desktop')
 const run=spawnSync(process.execPath,cmd,{timeout:66000,encoding:'utf8',env:{...process.env,CHROME_PATH:chrome}})
 if(!fs.existsSync(f))throw Error('LH exit '+run.status+' '+(run.stderr||'').slice(0,130))
 const j=JSON.parse(fs.readFileSync(f,'utf8')),a=j.audits
 assert(!j.runtimeError,j.runtimeError?.code)
 assert.equal(new URL(j.finalDisplayedUrl||j.finalUrl).pathname,location)
 assert(Number.isFinite(j.categories.performance.score)&&Number.isFinite(a['largest-contentful-paint']?.numericValue))
 const document=(a['network-requests']?.details?.items||[]).find(o=>o.resourceType==='Document')
 const checkedStatus=document?.statusCode??(a['http-status-code']?.score===1?200:null)
 const m={name,mode,pass,checkedStatus,version:j.lighthouseVersion,score:Math.round(j.categories.performance.score*100)}
 for(const [k,id] of Object.entries({LCP:'largest-contentful-paint',FCP:'first-contentful-paint',CLS:'cumulative-layout-shift',TBT:'total-blocking-time',bytes:'total-byte-weight',SI:'speed-index',server:'server-response-time'}))m[k]=a[id]?.numericValue
 m.top=Object.entries(a).filter(([k,v])=>v.score!=null&&v.score<.9&&v.metricSavings?.LCP>0).map(([key,v])=>[key,v.metricSavings.LCP]).sort((a,b)=>b[1]-a[1]).slice(0,6)
 m.heavy=(a['network-requests']?.details?.items||[]).filter(o=>o.transferSize>40000&&o.url.startsWith(base+'/')).sort((x,y)=>y.transferSize-x.transferSize).slice(0,6).map(o=>[new URL(o.url).pathname,o.transferSize])
 m.failing=(a['network-requests']?.details?.items||[]).filter(o=>o.url.startsWith(base+'/')&&(!o.statusCode||o.statusCode>=400)).map(o=>new URL(o.url).pathname)
 console.log(name,mode,pass,m.score,Math.round(m.LCP),m.CLS,m.failing.length)
 data.lh.push(m)
}
;(async()=>{
 await confirm()
 if(process.env.MODE==='vitals'){
   const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-quic','--disable-http2']})
   try{
    for(const pass of [1,2,3])for(const width of [390,1440])for(const [name,location] of Object.entries(profiles)){
     const ctx=await browser.newContext({viewport:{width,height:width===390?844:960},isMobile:width===390,hasTouch:width===390,locale:'ru-RU',serviceWorkers:'block'})
     await ctx.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(base+'/')&&!r.request().url().includes('/api/')?r.continue():r.abort())
     try{await lab(ctx,name,location,width,pass)}catch(e){console.log(name,width,e.name);data.errors.push({name,width,pass,msg:e.message.split('\n')[0].slice(0,120)})}
     finally{await ctx.close();save()}
    }
   }finally{await browser.close()}
 }else{
   const mode=process.env.MODE
   for(const pass of [Number(process.env.PASS)])for(const [name,location] of Object.entries(profiles)){
      try{runLH(name,location,mode,pass)}catch(e){console.log(name,mode,pass,e.message.slice(0,150));data.errors.push({name,mode,pass,msg:e.message.slice(0,160)})}
      save()
   }
 }
 await confirm();data.verified=true;save()
 assert.equal(data.errors.length,0)
 if(process.env.MODE==='vitals'){
   assert.equal(data.vitals.length,30);assert(data.vitals.every(v=>!v.overflow&&!v.broken&&Number.isFinite(v.INP)))
 }else{
   assert.equal(data.lh.length,5);assert(data.lh.every(r=>r.checkedStatus===200&&!r.failing.length))
 }
})().catch(e=>{console.error(e.message.slice(0,150));process.exitCode=1})

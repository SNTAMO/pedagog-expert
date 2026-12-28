const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const {chromium}=require(require.resolve('playwright-core',{paths:[process.cwd()]}))
const onRunner=process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='SNTAMO/pedagog-expert'
const base=onRunner?'https://pedagog-expert.ru':process.argv[2]
if (!onRunner)assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
const out=onRunner?'mask-check':path.join(__dirname,'mask-local')
fs.mkdirSync(out,{recursive:true})
const expected=process.env.RELEASE
const tests=[]
const full='+7 (912) 345-67-89'
let blockedLeads=0
async function visit(page,route) {
 const res=await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:25000})
 assert.equal(new URL(page.url()).origin,base)
 assert.equal(res.status(),200)
 assert.match(res.headers()['x-robots-tag']||'',/noindex/i)
 assert.match(await page.locator('meta[name="robots"]').first().getAttribute('content'),/noindex/i)
 const f=page.locator('#inquiry-phone')
 await f.waitFor()
 await page.waitForFunction(()=>Object.keys(document.querySelector('#inquiry-phone')).some(k=>k.startsWith('__reactProps')),null,{timeout:16000})
 await page.waitForTimeout(450)
 const reject=page.getByRole('button',{name:'Отказаться',exact:true})
 if (await reject.isVisible())await reject.click()
 await f.pressSequentially('89123456789')
 assert.equal(await f.inputValue(),full)
 await f.press('2')
 assert.equal(await f.inputValue(),full)
 await f.evaluate(i=>i.setSelectionRange(5,6))
 await f.press('4')
 assert.equal(await f.inputValue(),'+7 (942) 345-67-89')
 await f.fill('8 (912) 345-67-8')
 assert.equal(await f.inputValue(),'+7 (912) 345-67-8')
 await f.fill('')
 await f.focus()
 await page.keyboard.insertText('9123456789')
 assert.equal(await f.inputValue(),full)
 await f.blur()
 const w=page.viewportSize().width
 if(route==='/'){
    await f.evaluate(el=>el.closest('form').scrollIntoView({block:'center',behavior:'instant'}))
    await page.waitForTimeout(400)
    await page.screenshot({path:path.join(out,'inline-'+w+'.png')})
 }
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
 await page.waitForTimeout(400)
 const regular=page.locator('[data-inquiry-trigger]:not([data-inquiry-trigger="bar"])').first()
 const trigger=await regular.isVisible()?regular:page.locator('[data-inquiry-trigger="bar"]').first()
 await trigger.click()
 const popup=page.locator('#dialog-phone')
 await popup.waitFor()
 await popup.pressSequentially('84950122206')
 assert.equal(await popup.inputValue(),'+7 (495) 012-22-06')
 assert.equal(await f.inputValue(),full)
 assert(await popup.evaluate(el=>el.closest('dialog').scrollWidth<=el.closest('dialog').clientWidth))
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 if(route!=='/'){
    await page.waitForTimeout(300)
    await page.screenshot({path:path.join(out,'popup-'+w+'.png')})
 }
 await page.keyboard.press('Escape')
 await page.locator('dialog[open]').waitFor({state:'detached'})
 await trigger.click()
 await popup.waitFor()
 assert.equal(await popup.inputValue(),'')
 tests.push({route,width:w,inline:true,dialog:true,noindex:true})
 console.log('OK',route,w,'inline, popup, noindex')
}
;(async()=>{
 if(onRunner){
   assert.match(expected,/^[0-9a-f]{40}$/)
   const res=await fetch(base+'/deployment-revision.txt',{redirect:'error',signal:AbortSignal.timeout(12000)})
   assert.equal(res.status,200)
   assert.equal((await res.text()).trim(),expected)
 }
 const browser=await chromium.launch({executablePath:onRunner?'/usr/bin/google-chrome':'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking','--disable-sync','--no-first-run','--disable-quic','--disable-http2']})
 try{
   for (const width of [390,1440]){
     const ctx=await browser.newContext({viewport:{width,height:width===390?844:960},hasTouch:width===390,isMobile:width===390,serviceWorkers:'block',reducedMotion:'reduce',locale:'ru-RU'})
     await ctx.route('**/*',r=>{
       const req=r.request(),u=new URL(req.url())
       if(u.pathname.startsWith('/api/lead')||req.method()!=='GET'){blockedLeads++;return r.abort()}
       if(u.origin!==base)return r.abort()
       return r.continue()
     })
     await ctx.addInitScript(()=>document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true))
     for (const route of ['/','/programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya']){
       for(let n=1;n<=3;n++){
         const page=await ctx.newPage()
         page.setDefaultTimeout(10000)
         try{await visit(page,route);break}
         catch(e){console.log('Check',route,width,n,e.name);if(!onRunner||n===3)throw e}
         finally{await page.close()}
       }
     }
     await ctx.close()
   }
   assert.equal(blockedLeads,0)
   assert.equal(tests.length,4)
   fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({revision:expected,tests,blockedLeads},null,2))
   console.log('Verified masks, noindex and zero submissions',expected||'local')
 }finally{await browser.close()}
})().catch(e=>{console.error(String(e).split('\n').slice(0,6).join('\n'));process.exitCode=1})

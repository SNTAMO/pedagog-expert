import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium,devices} from 'playwright-core';

assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
const base='https://pedagog-expert.ru';
const revision=process.env.EXPECTED_REVISION;
assert.match(revision,/^[a-f0-9]{40}$/);
const out='mobile-contact-evidence';
fs.mkdirSync(out,{recursive:true});
const report={base,revision,started:new Date().toISOString(),tests:[],unexpectedRequests:[],pageErrors:[]};
const samples=[
  ['pk-uchitel-matematiki','Учитель математики'],
  ['pp-vospitatel-doshkolnogo-uchrezhdeniya','Воспитатель дошкольного образовательного учреждения']
];
async function get(route,expectedStatus=200){
  const res=await fetch(base+route,{redirect:'error',cache:'no-store'});
  assert.equal(res.status,expectedStatus,route);
  return res;
}
async function checkRevision(){
  const res=await get('/deployment-revision.txt');
  assert.equal((await res.text()).trim(),revision);
}
await checkRevision();
report.robots=await (await get('/robots.txt')).text();
assert.match(report.robots,/^Disallow:[ \t]*\/[ \t]*$/mi);
report.leadsStatus=(await get('/api/lead',503)).status;
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
try {
  for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]){
    const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},deviceScaleFactor:1,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
    await ctx.route('**/*',route=>{
      const req=route.request();
      if(new URL(req.url()).origin===base&&['GET','HEAD'].includes(req.method()))return route.continue();
      report.unexpectedRequests.push({method:req.method(),origin:new URL(req.url()).origin});
      return route.abort();
    });
    const page=await ctx.newPage();
    page.on('pageerror',e=>report.pageErrors.push(e.message));
    for(const [slug,title] of width===390?samples:samples.slice(0,1)){
      const url=base+'/programmy/'+slug;
      const response=await page.goto(url,{waitUntil:'networkidle'});
      assert.equal(response.status(),200);assert.equal(response.url(),url);
      const header=await response.headerValue('x-robots-tag');
      const meta=await page.locator('meta[name="robots"]').first().getAttribute('content');
      assert.match(header||'',/\bnoindex\b/i);assert.match(meta||'',/\bnoindex\b/i);
      await page.getByRole('heading',{level:1,name:title,exact:true}).waitFor();
      assert.equal(await page.locator('main form').count(),0);
      const cta=page.locator('.ped-application-bar').getByRole('link',{name:/Связаться по программе/});
      if(width===390&&slug===samples[0][0]){
        await page.locator('.ped-program-hero img').evaluate(img=>img.decode());
        await page.screenshot({path:path.join(out,'program-390.png')});
      }
      await cta.tap();
      await page.waitForFunction(()=>location.hash==='#zayavka'&&document.activeElement?.id==='zayavka');
      await cta.waitFor({state:'hidden'});
      const section=page.getByRole('region',{name:'Связаться по программе',exact:true});
      const phone=section.getByRole('link',{name:/Позвонить/}),mail=section.getByRole('link',{name:/Написать на почту/});
      assert.ok((await phone.innerText()).includes('+7 (499) 111-28-78'));
      assert.ok((await mail.innerText()).includes('info@pedagog-expert.ru'));
      const [a,b]=await Promise.all([phone.boundingBox(),mail.boundingBox()]);
      assert.ok(a.height>=44&&b.height>=44&&a.y+a.height<=b.y);
      assert.equal(a.x,b.x);assert.equal(a.width,b.width);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      // Record the link activated by a real tap, suppressing the external phone/mail handler.
      await section.evaluate(el=>el.addEventListener('click',event=>{
        const link=event.target.closest('a');
        if(link){event.preventDefault();el.dataset.tap=JSON.stringify({trusted:event.isTrusted,href:link.href});}
      },true));
      await phone.tap();
      const call=JSON.parse(await section.getAttribute('data-tap'));
      assert.deepEqual(call,{trusted:true,href:'tel:+74991112878'});
      await mail.tap();
      const message=JSON.parse(await section.getAttribute('data-tap'));
      const target=new URL(message.href);
      assert.ok(message.trusted);assert.equal(target.protocol,'mailto:');assert.equal(target.pathname,'info@pedagog-expert.ru');
      const subject=target.searchParams.get('subject');assert.equal(subject,'Вопрос о программе «'+title+'»');
      if(width===390)await page.screenshot({path:path.join(out,slug+'-390.png')});
      report.tests.push({url,width,height,title,http:response.status(),header,meta,call:call.href,email:target.pathname,subject});
    }
    await ctx.close();
  }
  assert.deepEqual(report.pageErrors,[]);
  assert.deepEqual(report.unexpectedRequests,[]);
  await checkRevision();
  report.finished=new Date().toISOString();
} finally {
  await browser.close();
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
}

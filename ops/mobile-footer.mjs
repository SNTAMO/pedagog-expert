import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium, devices} from 'playwright-core';

assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
const base='https://pedagog-expert.ru';
const revision=process.env.EXPECTED_REVISION;
assert.match(revision,/^[0-9a-f]{40}$/);
const out='footer-evidence';
fs.mkdirSync(out,{recursive:true});
const report={revision,checks:[],started:new Date().toISOString()};
async function verifyRevision(){
  const response=await fetch(base+'/deployment-revision.txt',{redirect:'error',cache:'no-store'});
  assert.equal(response.status,200);
  assert.equal((await response.text()).trim(),revision);
}
await verifyRevision();
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
try {
  for(const [width,height] of [[360,800],[390,844]]){
    const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},deviceScaleFactor:1,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
    await ctx.route('**/*',route=>{
      const request=route.request();
      return new URL(request.url()).origin===base && ['GET','HEAD'].includes(request.method()) ? route.continue() : route.abort();
    });
    const page=await ctx.newPage();
    page.on('response',r=>{if(r.request().resourceType()==='document')console.log('Document',r.status(),r.url());});
    for(const [id,route] of [['home','/'],['catalog','/programmy'],['program','/programmy/pk-uchitel-matematiki']]){
      console.log('Opening',route,width);
      const response=await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:65000});
      assert.equal(response.status(),200);
      assert.equal(response.url(),base+route);
      const header=await response.headerValue('x-robots-tag');
      const meta=await page.locator('meta[name="robots"]').first().getAttribute('content');
      assert.match(header||'',/\bnoindex\b/i);assert.match(meta||'',/\bnoindex\b/i);
      const footer=page.getByRole('contentinfo');
      await footer.waitFor({state:'visible'});
      assert.equal(await footer.count(),1);
      await footer.evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      const text=await footer.innerText();
      assert.doesNotMatch(await footer.textContent(),/локальный\s+просмотр/iu);
      assert.ok(text.includes('Дополнительное профессиональное образование для педагогов'));
      assert.doesNotMatch(await footer.textContent(),/фотоиллюстрации|заявки\s+не\s+отправляются/iu);
      assert.deepEqual(await footer.locator('.ped-footer-bottom > p').allTextContents(),['Дополнительное профессиональное образование для педагогов']);
      const lastLine=footer.getByText('Дополнительное профессиональное образование для педагогов',{exact:true});
      const bounds=await lastLine.boundingBox();
      assert.ok(bounds && bounds.y>=0 && bounds.y+bounds.height<=height+1);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width===390)await page.screenshot({path:out+'/'+id+'-390.png'});
      report.checks.push({width,height,url:response.url(),status:response.status(),footer:text,header,meta});
    }
    await ctx.close();
  }
  await verifyRevision();
  report.finished=new Date().toISOString();
} finally {
  await browser.close();
  fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));
}

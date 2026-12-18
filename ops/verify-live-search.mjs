import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium, devices} from 'playwright-core';

// This check reaches the public site only from its GitHub Actions runner.
assert.equal(process.env.GITHUB_ACTIONS, 'true');
assert.equal(process.env.GITHUB_REPOSITORY, 'SNTAMO/pedagog-expert');
const base = 'https://pedagog-expert.ru';
const revision = process.env.EXPECTED_REVISION;
assert.match(revision, /^[a-f0-9]{40}$/);
const out = 'mobile-search-evidence';
fs.mkdirSync(out, {recursive:true});
const report = {base,revision,started:new Date().toISOString(),scenarios:[]};
const cases = [
  {id:'teacher',type:'pk',label:'Повышение квалификации',query:'повышение квалификации учителя математики',
    first:'Учитель математики',second:'Актуальные вопросы преподавания математики в условиях реализации ФГОС',expected:7,total:262,direction:'predmety',scoped:65},
  {id:'educator',type:'pp',label:'Переподготовка',query:'воспитатель детского сада',
    first:'Воспитатель дошкольного образовательного учреждения',second:'Воспитатель дошкольного образовательного учреждения (ДОУ) в рамках реализации ФГОС',expected:2,total:256,direction:'doshkolnoe',scoped:8}
];
async function getText(route) {
  const response = await fetch(base + route, {redirect:'error', cache:'no-store'});
  assert.equal(response.status,200);
  return response.text();
}
assert.equal((await getText('/deployment-revision.txt')).trim(),revision);
const robots = await getText('/robots.txt');
assert.match(robots, /^Disallow:\s*\/\s*$/mi);
report.robots = robots.trim();
const browser = await chromium.launch({executablePath:'/usr/bin/google-chrome', headless:true});
try {
  for (const [width,height] of [[390,844],[360,800]]) {
    const ctx = await browser.newContext({...devices['Pixel 7'], viewport:{width,height},
      deviceScaleFactor:1, locale:'ru-RU', serviceWorkers:'block', reducedMotion:'reduce'});
    await ctx.route('**/*', route=>{
      const req=route.request();
      return new URL(req.url()).origin===base && ['GET','HEAD'].includes(req.method()) ? route.continue() : route.abort();
    });
    const page = await ctx.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const button = name=>page.getByRole('button',{name,exact:true});
    const input = page.locator('#catalog-search');
    const count = n=>page.locator('#catalog-results').getByText('Найдено программ: '+n,{exact:true}).waitFor();
    const filters = page.locator('.ped-filter-toggle');
    async function applyQuery(q){
      await input.fill(q);
      await button('Найти').tap();
      await page.waitForFunction(value=>new URLSearchParams(location.search).get('q')===value,q);
    }
    for (const c of cases) {
      await page.goto(base+'/programmy',{waitUntil:'networkidle'});
      await filters.tap();
      await button(c.label).tap();
      await button('Показать программы').tap();
      await count(c.total);
      await applyQuery(c.query);
      await count(c.expected);
      const resultUrl=page.url();
      const params=new URL(resultUrl).searchParams;
      assert.equal(params.get('type'),c.type);
      assert.equal(params.get('q'),c.query);
      // A fresh document load checks the exact shareable link and its HTTP headers.
      const response=await page.reload({waitUntil:'networkidle'});
      assert.equal(response.status(),200);
      assert.equal(response.url(),resultUrl);
      const header=await response.headerValue('x-robots-tag');
      const meta=await page.locator('meta[name="robots"]').first().getAttribute('content');
      assert.match(header||'',/\bnoindex\b/i);
      assert.match(meta||'',/\bnoindex\b/i);
      await count(c.expected);
      assert.equal(await input.inputValue(),c.query);
      const titles=await page.locator('.ped-course h3').allTextContents();
      assert.equal(titles.length,c.expected);
      assert.deepEqual(titles.slice(0,2),[c.first,c.second]);
      const paths=await page.locator('.ped-course a').evaluateAll(links=>links.map(a=>new URL(a.href).pathname));
      assert.equal(paths.length,c.expected);
      assert.ok(paths.every(p=>p.startsWith('/programmy/'+c.type+'-')));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.locator('#catalog-results').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      const file=c.id+'-'+width+'.png';
      await page.screenshot({path:path.join(out,file),animations:'disabled'});
      await button('Очистить запрос').tap();
      await count(c.total);
      assert.equal(await input.inputValue(),'');
      assert.equal(new URL(page.url()).search,'?type='+c.type);
      await filters.tap();
      await page.locator('#catalog-filters select').selectOption(c.direction);
      await button('Показать программы').tap();
      await applyQuery('абракадабраззз');
      await count(0);
      await button('Очистить запрос').tap();
      await count(c.scoped);
      const kept=new URL(page.url()).searchParams;
      assert.equal(kept.get('type'),c.type);
      assert.equal(kept.get('direction'),c.direction);
      assert.equal(kept.has('q'),false);
      await filters.tap();
      await button('Сбросить все фильтры').tap();
      await count(518);
      assert.equal(new URL(page.url()).search,'');
      report.scenarios.push({width,height,query:c.query,resultUrl,http:response.status(),header,meta,titles,
        count:titles.length,afterClear:c.total,afterEmptyClear:c.scoped,afterFullReset:518,file});
      console.log(width,c.query,titles.length,titles[0],header,meta);
    }
    assert.deepEqual(errors,[]);
    await ctx.close();
  }
  assert.equal((await getText('/deployment-revision.txt')).trim(),revision);
  report.finished=new Date().toISOString();
} finally {
  await browser.close();
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));
}

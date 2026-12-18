import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium,devices} from 'playwright-core';

assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
const base = 'https://pedagog-expert.ru';
const revision = process.env.EXPECTED_REVISION;
assert.match(revision,/^[a-f0-9]{40}$/);
const out = 'mobile-home-evidence';
fs.mkdirSync(out,{recursive:true});
async function getPublicText(route) {
  const response = await fetch(base+route,{redirect:'error',cache:'no-store'});
  assert.equal(response.status,200);
  return response.text();
}
assert.equal((await getPublicText('/deployment-revision.txt')).trim(),revision);
const robots=await getPublicText('/robots.txt');
assert.match(robots,/^Disallow:[ \t]*\/[ \t]*$/mi);
const catalog = '/programmy?type=pk&q='+encodeURIComponent('повышение квалификации учителя математики');
const result = {base,revision,catalog,robots,started:new Date().toISOString(),pages:{},viewports:[],clicks:[]};
const browser = await chromium.launch({executablePath:'/usr/bin/google-chrome'});
try {
  for (const [width,height] of [[320,568],[360,800],[390,844],[430,932],[1280,900]]) {
    const mobile = width<700;
    const ctx = await browser.newContext({...(mobile?devices['Pixel 7']:{}),viewport:{width,height},deviceScaleFactor:1,locale:'ru-RU',reducedMotion:'reduce'});
    await ctx.route('**/*',route=>new URL(route.request().url()).origin===base&&['GET','HEAD'].includes(route.request().method())?route.continue():route.abort());
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    async function open(route) {
      const response = await page.goto(base+route,{waitUntil:'networkidle',timeout:60000});
      assert.equal(response.status(),200);
      assert.equal(response.url(),new URL(route,base).href);
      const header=await response.headerValue('x-robots-tag');
      const meta=await page.locator('meta[name="robots"]').first().getAttribute('content');
      assert.match(header||'',/\bnoindex\b/i);
      assert.match(meta||'',/\bnoindex\b/i);
      result.pages[route]={url:response.url(),http:response.status(),header,meta};
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
    }
    async function checkNavigation(target,activate) {
      await Promise.all([page.waitForURL(url=>url.pathname===target),activate()]);
      await page.locator('main h1').first().waitFor();
    }
    const controls=page.locator('.ped-hero-options a');
    await open('/');
    const main=await controls.evaluateAll(links=>links.map(a=>{
      const r=a.getBoundingClientRect();return {text:a.querySelector('strong').textContent,y:r.y,bottom:r.bottom,width:r.width,x:r.x};
    }));
    assert.deepEqual(main.map(a=>a.text),['Повышение квалификации','Переподготовка']);
    assert.ok(main.every(a=>a.y>=0&&a.bottom<=height),JSON.stringify(main));
    if(mobile){
      assert.equal(main[0].width,main[1].width);assert.equal(main[0].x,main[1].x);
      assert.ok(main[0].bottom<main[1].y);
      assert.equal(main[0].width,await page.locator('.ped-hero .ped-container').evaluate(el=>el.clientWidth));
    }
    await page.locator('.ped-hero-grid > img').evaluate(img=>img.decode());
    if(width===360||width===390)await page.screenshot({path:path.join(out,'home-'+width+'.png')});
    if(width===390){
      for(const [i,route] of ['/povyshenie-kvalifikacii','/perepodgotovka'].entries()){
        await checkNavigation(route,()=>controls.nth(i).tap());
        await page.locator('.ped-program-card').first().waitFor();
        await open(route);
        await open('/');
      }
    }
    async function openResults(){
      await open(catalog);
      await page.getByText('Найдено программ: 7',{exact:true}).waitFor();
    }
    await openResults();
    const cards=page.locator('.ped-program-card'),first=cards.first(),link=first.getByRole('link');
    const layout=await cards.evaluateAll(nodes=>nodes.map(el=>{
      const y=selector=>el.querySelector(selector).getBoundingClientRect();
      return {title:el.querySelector('h3').textContent,titleBottom:y('h3').bottom,hoursBottom:y('.ped-course-facts span').bottom,
        photoTop:y('img').top,photoBottom:y('img').bottom,titleTop:y('h3').top,
        links:el.querySelectorAll('a[href]').length,extraControls:el.querySelectorAll('button,input,select,[tabindex]').length};
    }));
    assert.equal(layout.length,7);
    assert.ok(layout.every(c=>c.links===1&&c.extraControls===0));
    assert.ok(layout.every(c=>mobile?Math.max(c.titleBottom,c.hoursBottom)<=c.photoTop:c.photoBottom<=c.titleTop));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(width===360||width===390){
      await page.locator('#catalog-results').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      await first.locator('img').evaluate(el=>el.decode());
      await page.screenshot({path:path.join(out,'catalog-'+width+'.png')});
    }
    const target=await link.getAttribute('href');
    result.program=target;
    if(width===390){
      for(const [name,selector] of [['Название','h3'],['Часы','.ped-course-facts span'],['Фотография','img'],['Подробнее','.ped-button'],['Свободное поле','a']]){
        await checkNavigation(target,()=>selector==='a'?link.tap({position:{x:10,y:6}}):first.locator(selector).first().tap());
        await page.getByRole('heading',{level:1,name:'Учитель математики',exact:true}).waitFor();
        if(name==='Фотография') await open(target);
        result.clicks.push(name);
        await openResults();
      }
    }
    if(!mobile){
      await page.locator('#catalog-results button').focus();
      await page.keyboard.press('Tab');
      assert.ok(await link.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')));
      assert.equal(await first.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
      await checkNavigation(target,()=>page.keyboard.press('Enter'));
      result.clicks.push('Клавиатура: Tab, Enter');
    }
    assert.deepEqual(errors,[]);
    result.viewports.push({width,height,actions:main,firstProgram:layout[0].title,programsChecked:layout.length});
    await ctx.close();
  }
  assert.equal(Object.keys(result.pages).length,5);
  assert.equal((await getPublicText('/deployment-revision.txt')).trim(),revision);
  result.finished=new Date().toISOString();
  console.log(JSON.stringify(result));
} finally {
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
  await browser.close();
}

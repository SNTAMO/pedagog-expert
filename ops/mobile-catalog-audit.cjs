const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

const origin = 'https://pedagog-expert.ru';
const out = 'mobile-catalog-evidence';
fs.mkdirSync(out, {recursive:true});
const report = {origin, date:new Date().toISOString(), layouts:[], errors:[]};
const teacherTitle = 'Актуальные вопросы преподавания математики в условиях реализации ФГОС';
const educatorTitle = 'Воспитатель дошкольного образовательного учреждения';
async function measure(locator) {
  return locator.evaluate(el => {
    const r = el.getBoundingClientRect();
    return {y:Math.round(r.top+scrollY), x:Math.round(r.left), w:Math.round(r.width), h:Math.round(r.height)};
  });
}
async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
}
async function layout(browser,width,height) {
  const ctx = await browser.newContext({viewport:{width,height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ru-RU', reducedMotion:'reduce', serviceWorkers:'block'});
  await ctx.route('**/*', route=>{
    const req = route.request();
    return ['GET','HEAD'].includes(req.method()) && new URL(req.url()).origin===origin ? route.continue() : route.abort();
  });
  const page = await ctx.newPage();
  const data={width,height,shots:[],steps:[],queries:[]};
  report.layouts.push(data);
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>report.errors.push(e.message));
  const $=sel=>page.locator(sel);
  async function snap(name) {
    if(width!==390 && !['home','filters'].includes(name))return;
    const file=width+'-'+name+'.png';
    await page.screenshot({path:path.join(out,file),animations:'disabled'});
    data.shots.push(file);
  }
  async function tap(locator,label) {
    const href=await locator.getAttribute('href');
    const expected=href ? new URL(href,page.url()) : null;
    await locator.tap();
    if(expected)await page.waitForURL(url=>url.pathname.replace(/\/$/, '')===expected.pathname.replace(/\/$/, '') && url.hash===expected.hash);
    await settle(page);
    data.steps.push({label,path:new URL(page.url()).pathname});
  }
  async function goHome() {
    await page.goto(origin+'/',{waitUntil:'networkidle'});
    await settle(page);
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  }
  async function search(query) {
    await $('#catalog-search').fill(query);
    await tap(page.getByRole('button',{name:'Найти',exact:true}),'Найти «'+query+'»');
    await page.waitForFunction(q=>new URLSearchParams(location.search).get('q')===q,query);
    const result={query,path:new URL(page.url()).pathname,count:await $('.ped-result-row [role=status]').innerText(),titles:(await $('.ped-course h3').allTextContents()).slice(0,5)};
    data.queries.push(result);
    return result;
  }
  async function card(title,tag) {
    const l=page.getByRole('link',{name:'Подробнее: '+title,exact:true});
    const row=l.locator('xpath=ancestor::article[1]');
    const pos=await measure(l), cardSize=await measure(row);
    await tap(l,'Подробнее: '+title);
    await page.getByRole('heading',{level:1,name:title,exact:true}).waitFor();
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    const mobileCta=page.locator('.ped-application-bar a:visible, .ped-hero-application:visible').first();
    await mobileCta.waitFor();
    const info={url:page.url(),listCta:pos,card:cardSize,facts:await $('.ped-program-facts').innerText(),factPosition:await measure($('.ped-program-facts')),cta:await measure(mobileCta),
      topicCount:await $('#soderzhanie .ped-topic-list li').count(),methods:await page.locator('main a[href^="tel:"], main a[href^="mailto:"]').allTextContents(),
      widthOverflow:await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)};
    await snap(tag+'-detail');
    await tap(mobileCta,'Подать заявку (переход к форме)');
    await page.waitForFunction(()=>location.hash==='#zayavka');
    info.form={heading:await $('#zayavka h2').first().innerText(),notice:await $('#zayavka .ped-form-notice').innerText(),placeholderBoxes:await $('#zayavka input:not([type=hidden])').count(),noticePosition:await measure($('#zayavka .ped-form-notice')),viewportTop:await page.evaluate(()=>Math.round(scrollY))};
    await snap(tag+'-form');
    return info;
  }
  try {
    await goHome();
    const types=$('.ped-type-card');
    data.home={cta:await measure(page.getByRole('link',{name:'Выбрать программу',exact:true})),typeLinks:await Promise.all([measure(types.nth(0).getByRole('link')),measure(types.nth(1).getByRole('link'))]),labels:await types.getByRole('link').allTextContents(),search:await measure($('#home-search'))};
    await snap('home');
    await tap(page.getByRole('link',{name:'Выбрать программу',exact:true}),'Выбрать программу');
    data.general={search:await measure($('#catalog-search')),filter:await measure($('.ped-filter-toggle')),found:await $('.ped-result-row').innerText(),firstCard:await measure($('.ped-course').first())};
    await snap('catalog');
    await tap($('.ped-filter-toggle'),'Фильтры');
    const typeButton=page.getByRole('button',{name:'Повышение квалификации',exact:true});
    await tap(typeButton,'Повышение квалификации');
    data.filter={state:await $('.ped-result-row').innerText(),selected:await typeButton.getAttribute('aria-pressed'),typeButton:await measure(typeButton),direction:await measure($('#catalog-filters select')),apply:await measure(page.getByRole('button',{name:'Показать программы'})),reset:await measure(page.getByRole('button',{name:'Сбросить фильтры',exact:true}).first())};
    await snap('filters');
    await tap(page.getByRole('button',{name:'Показать программы'}),'Показать программы');
    await search('учитель математики');
    if(await $('.ped-empty').count()) {
      await $('.ped-empty').scrollIntoViewIfNeeded(); await snap('teacher-empty');
    }
    await search('математика');
    await search('математики');
    data.teacher=await card(teacherTitle,'teacher');
    await goHome();
    await tap(types.nth(1).getByRole('link'),'Смотреть программы в блоке переподготовки');
    data.educatorHub={defaultFilterText:await $('.ped-filter-toggle').innerText(),found:await $('.ped-result-row').innerText(),directions:await measure(page.getByText('Направления обучения',{exact:true})),firstCard:await $('.ped-course h3').first().innerText(),firstCta:await measure($('.ped-course').first().getByRole('link'))};
    await tap(page.getByText('Направления обучения',{exact:true}),'Направления обучения');
    const preschool=page.getByRole('navigation',{name:'Направления обучения'}).getByRole('link',{name:/Дошкольное образование/});
    data.educatorHub.direction=await measure(preschool);
    await snap('directions');
    await tap(preschool,'Дошкольное образование');
    data.educatorList={header:await $('h1').innerText(),found:await $('.ped-result-row').innerText(),cards:(await $('.ped-course h3').allTextContents()).slice(0,4)};
    await snap('educator-list');
    data.educator=await card(educatorTitle,'educator');
    // An additional discovery test via the home page navigation and a free-text query.
    await goHome();
    await tap(page.getByRole('button',{name:'Меню'}),'Меню');
    data.menu=await $('#main-navigation a').allTextContents();
    await tap($('#main-navigation').getByRole('link',{name:'Переподготовка',exact:true}),'Переподготовка в меню');
    await search('воспитатель детского сада');
    await page.locator('#catalog-search').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
    await snap('educator-empty');
    await search('воспитатель');
    await goHome();
    await tap(page.getByRole('link',{name:'Выбрать программу',exact:true}),'Контроль поиска в общем каталоге');
    await tap($('.ped-filter-toggle'),'Фильтры');
    await tap(page.getByRole('button',{name:'Повышение квалификации',exact:true}),'Повышение квалификации');
    await tap(page.getByRole('button',{name:'Показать программы'}),'Показать программы');
    await search('повышение квалификации учителя математики');
    await page.locator('#catalog-search').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
    await snap('teacher-empty');
    if(await $('.ped-empty').count()) {
      await tap($('.ped-empty').getByRole('button',{name:'Сбросить фильтры'}),'Сбросить фильтры в пустой выдаче');
      data.reset={url:page.url(),found:await $('.ped-result-row').innerText(),input:await $('#catalog-search').inputValue()};
    }
    await goHome();
    await tap(page.getByRole('button',{name:'Меню'}),'Прямой маршрут учителя через меню');
    await tap(page.locator('#main-navigation').getByRole('link',{name:'Повышение квалификации',exact:true}),'Повышение квалификации в меню');
    data.teacherViaMenu=await search('математики');
    await tap(page.getByRole('link',{name:'Подробнее: '+teacherTitle,exact:true}),'Открыть программу учителя из меню');
    await page.getByRole('heading',{level:1,name:teacherTitle,exact:true}).waitFor();
    return data;
  } finally {await ctx.close();}
}
(async()=>{
  const res=await fetch(origin+'/deployment-revision.txt');
  assert.equal(res.status,200);
  report.revision=(await res.text()).trim();
  assert.match(report.revision,/^[0-9a-f]{40}$/);
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
  try {
    for(const v of [[390,844],[360,800]])await layout(browser,...v);
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(out,'journeys.json'),JSON.stringify(report,null,2));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

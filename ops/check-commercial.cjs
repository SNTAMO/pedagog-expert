const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {chromium,devices} = require('playwright-core');
const base = 'https://pedagog-expert.ru';
const revision = process.env.EXPECTED_REVISION;
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/commercial-20261222-7c7003c');
assert.equal(revision, '7c7003ce5638a17d699fde5a8982f60f65169d8a');
const out = 'mobile-commercial-evidence';
fs.mkdirSync(out,{recursive:true});
const results={base,revision,pages:[],errors:[],links:{}};
const get = async (href) => {
  const url = new URL(href,base);
  assert.equal(url.origin,base);
  for(let n=1; n<=3; n++){
    try{
      const r=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
      assert.equal(r.status,200,href);
      return await r.text();
    }catch(error){
      if(n===3) throw error;
      await new Promise(done=>setTimeout(done,1500*n));
    }
  }
};
async function checkRevision(){assert.equal((await get('/deployment-revision.txt')).trim(),revision);}
const links=new Set();
(async()=>{
  await checkRevision();
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
  try {
    for (const [width,height] of [[390,844],[360,800],[430,932]]) {
      const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},locale:'ru-RU',deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
      await ctx.route('**/*', route=>{
        const r=route.request();
        return new URL(r.url()).origin===base && ['GET','HEAD'].includes(r.method()) ? route.continue() : route.abort();
      });
      const page=await ctx.newPage();
      page.on('pageerror',e=>results.errors.push(e.message.slice(0,130)));
      for (const slug of ['o-proekte','dokumenty']) {
        const res=await page.goto(base+'/'+slug,{waitUntil:'domcontentloaded',timeout:60000});
        if(res.status()!==200) throw Error([slug,res.status(),(await page.locator('body').innerText()).slice(0,240)].join(' '));
        assert.equal(res.url(),base+'/'+slug);
        const header=res.headers()['x-robots-tag']||'';
        assert.match(header,/\bnoindex\b/i);
        await page.locator('main .ped-contact-methods').waitFor({state:'visible'});
        await page.locator('main img').first().evaluate(img=>img.decode(),{timeout:15000});
        await page.evaluate(()=>document.fonts.ready);
        const details=await page.locator('main').evaluate(el=>{
          const rect=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.bottom].map(Math.round)};
          const groups=Array.from(el.querySelectorAll('nav[aria-label*="СНТА"],nav[aria-label="Сведения об обучении"],.ped-contact-methods,section > div:has(> a > h3)')).map(x=>({rect:rect(x),links:[...x.querySelectorAll('a')].map(rect)}));
          return {title:document.title,h1:[...el.querySelectorAll('h1')].map(n=>n.innerText), hrefs:[...el.querySelectorAll('a')].map(a=>a.getAttribute('href')),
            robots:document.querySelector('meta[name=robots]')?.content, canonical:document.querySelector('link[rel=canonical]')?.href,
            ld:[...el.querySelectorAll('script[type="application/ld+json"]')].flatMap(s=>JSON.parse(s.textContent)['@graph'].map(v=>v['@type'])),
            inner:window.innerWidth,scroll:document.documentElement.scrollWidth,groups,images:[...el.querySelectorAll('img')].every(img=>img.naturalWidth>0&&img.alt),
            forms:el.querySelectorAll('form').length,placeholder:/готовится|скоро|локальн|на подготовке|в подготовке|что будет доступно|демонстрац|партн[её]р|₽|рублей|\bCRM\b|заявки не|\{\{/.test(el.innerText.toLowerCase())};
        });
        results.pages.push({slug,width,header,status:res.status(),...details});
        await page.screenshot({path:path.join(out,slug+'-'+width+'.png'),fullPage:true});
        const visible=await page.locator('main').innerText();
        assert.ok(!/Сайт находится|Локальный просмотр|Раздел находится|Что будет доступно здесь/i.test(visible));
        const labels = slug==='dokumenty'
          ? ['Документы и условия обучения','Л035-01298-77/00273901','Правила приёма','Образцы договоров','Диплом о профессиональной переподготовке','Удостоверение о повышении квалификации']
          : ['518','16','Кто поможет с выбором','7705520940','1127799013220','Какой вид обучения выбрать?'];
        for(const text of labels) assert.ok(visible.includes(text),text);
        assert.ok(await page.locator('main .ped-contact-methods a').count()===2);
        assert.equal(details.canonical,base+'/'+slug);
        assert.equal(details.inner,details.scroll);
        assert.equal(details.inner,width);
        assert.equal(details.h1.length,1);
        assert.match(details.robots,/noindex/i);
        assert.ok(details.canonical.endsWith('/'+slug));
        assert.ok(details.ld.includes('BreadcrumbList')&&details.ld.includes('WebPage'));
        assert.ok(!details.placeholder && details.images && details.forms===0);
        assert.ok(details.hrefs.includes('tel:+74991112878'));
        assert.ok(details.hrefs.some(h=>h.startsWith('mailto:info@pedagog-expert.ru?subject=')));
        assert.ok(details.hrefs.includes('/programmy'));
        if(slug==='dokumenty'){
          assert.deepEqual(details.hrefs.filter(x=>x.startsWith('https:')),['license','documents','platnye-obrazovatelnye-uslugi'].map(x=>'https://www.snta.ru/about/'+x+'/'));
        } else for(const href of ['/povyshenie-kvalifikacii','/perepodgotovka','/dokumenty','/kontakty']) assert.ok(details.hrefs.includes(href));
        details.hrefs.filter(x=>x.startsWith('/')).forEach(x=>links.add(x));
        if(width<=768){
          assert.equal(details.groups.length,slug==='o-proekte'?3:2);
          for(const group of details.groups) group.links.forEach(([x,y,w],i)=>{
            assert.ok(Math.abs(w-group.rect[2])<2 && Math.abs(x-group.rect[0])<2 && (!i || y>=group.links[i-1][3]),JSON.stringify(group));
          });
        }
        console.log('Verified',slug,width,res.status(),header,details.robots,'stacked contacts, photos, links, content');
        if (width===390 && slug==='o-proekte') {
          await page.locator('main a[href="/dokumenty"]').tap();
          await page.waitForURL(base+'/dokumenty');
          await page.getByRole('heading',{level:1,name:'Документы и условия обучения'}).waitFor({state:'visible'});
          results.tappedDocuments=true;
        }
        if (width===390 && slug==='dokumenty') {
          await page.locator('main a[href="/programmy"]').tap();
          await page.waitForURL(base+'/programmy');
          await page.locator('main h1').waitFor({state:'visible'});
          results.tappedCatalog=true;
        }
      }
      console.log(width,'OK');
      await ctx.close();
    }
    for(const href of links) {
      await get(href);
      results.links[href]=200;
    }
    await checkRevision();
    assert.deepEqual(results.errors,[]);
    assert.ok(results.tappedDocuments && results.tappedCatalog);
    assert.equal(results.pages.length,6);
    results.passed=true;
    results.finished=new Date().toISOString();
    console.log('Checked',results.pages.length,'mobile states, links',Object.keys(results.links).length,'deployed',revision);
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
  }
})().catch(err=>{console.error(err.stack.slice(0,500));process.exitCode=1});

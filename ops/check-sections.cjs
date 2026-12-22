const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright-core');
const base='https://pedagog-expert.ru',rev=process.env.EXPECTED_REVISION;
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/seven-20261222-5364458');
assert.equal(rev,'5364458e823804dfc719b8e26652d058b2cd5f7b');
const out='mobile-landing-evidence';
fs.mkdirSync(out,{recursive:true});
const sections=require('../data/section-guides.json'),catalog=require('../data/program-index.json');
const pages=[...sections,...require('../data/collections.json').filter(x=>x.guide?.mode==='subject')];
assert.equal(pages.length,7);
const result={base,rev,items:[],audit:[],counts:{},failures:[],external:[],nonRead:[]};
async function verify(path,status=200){
 for(let n=0;n<4;n++){
  try{
    const res=await fetch(base+path,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(17000)});
    assert.equal(res.status,status,path);return await res.text();
  }catch(e){if(n===3)throw e}
 }
}
async function installed(){assert.equal((await verify('/deployment-revision.txt')).trim(),rev)}
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
 try{
  await installed();
  assert.match(await verify('/robots.txt'),/^Disallow:\s*\/\s*$/mi);result.disallow=true;
  await verify('/api/lead',503);result.lead=503;
  const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width:390,height:844},deviceScaleFactor:1,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
  const p=await ctx.newPage();p.setDefaultTimeout(16000);
  let current='';
  await ctx.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url());
   if(u.origin!==base){result.external.push([current,u.origin,r.resourceType()]);return route.abort()}
   if(!['GET','HEAD'].includes(r.method())){result.nonRead.push([current,u.pathname,r.method()]);return route.abort()}
   if(r.headers()['next-router-prefetch'])return route.abort();
   return route.continue()
  });
  p.on('pageerror',e=>result.failures.push([current,e.message.slice(0,130)]));
  const inspect=async path=>{
   current=path;
   let res;
   for(let a=0;a<3;a++){
    try{
     res=await p.goto(base+path,{waitUntil:'load',timeout:32000});
     assert.equal(res.status(),200);assert.equal(res.url(),base+path);
     await p.waitForFunction(()=>document.fonts.status==='loaded'&&Array.from(document.querySelectorAll('main .ped-intro img')).every(i=>i.naturalWidth>0),null,{timeout:12000});
     break;
    }catch(e){if(a===2)throw e;console.log('retry',path)}
   }
   const info=await p.evaluate(()=>({
     robots:document.querySelector('meta[name=robots]')?.content,
     forms:Array.from(document.querySelectorAll('form'),f=>f.getAttribute('role')||'form'),
     inputs:document.querySelectorAll('input[type=tel],input[type=email]').length,
     counter:document.querySelector('[data-consent-counter]')?.getAttribute('data-consent-counter'),
     legalLinks:[...document.querySelectorAll('a[href="/politika"],a[href="/soglasie"]')].map(a=>a.pathname),
     draft:document.body.innerText.includes('Проект документа для согласования'),
     storageKeys:[Object.keys(localStorage).length,Object.keys(sessionStorage).length],
     documentCookies:document.cookie?document.cookie.split(';').length:0,
     contacts:[...new Set([...document.querySelectorAll('a[href^="mailto:"],a[href^="tel:"]')].map(a=>a.protocol))],
   }));
   const header=res.headers()['x-robots-tag'];
   for(const value of [header,info.robots])assert.ok(value&&value.includes('noindex')&&value.includes('nofollow'),path);
   result.audit.push({path,status:res.status(),header,...info});console.log('OK',path);return info;
  };
  for(const c of pages){
   await inspect(c.path);
   const key=c.path.slice(1).replaceAll('/','-');
   const first=await p.evaluate(()=>({
    title:document.title, h1:[...document.querySelectorAll('main h1')].map(a=>a.innerText),
    canon:document.querySelector('link[rel=canonical]').href,
    description:document.querySelector('meta[name=description]').content,
    overflow:document.documentElement.scrollWidth-innerWidth,
    items:[...document.querySelectorAll('main .ped-program-link')].map(a=>a.pathname.split('/').pop()),
    faq:[...document.querySelectorAll('main .ped-faq summary')].map(n=>n.textContent),
    links:[...document.querySelectorAll('main a[href^="/"]')].map(a=>a.getAttribute('href')),
    photo:document.querySelector('main .ped-intro img')?.naturalWidth||0
   }));
   assert.deepEqual(first.h1,[c.title]);assert.equal(first.canon,base+c.path);
   assert.ok(first.title.includes(c.seoTitle||c.title));assert.equal(first.description,c.description);
   assert.equal(first.overflow,0);assert.ok(first.photo>0);
   assert.deepEqual(first.items,c.programIds);assert.deepEqual(first.faq,c.faq.map(f=>f.question));
   for(const entry of [...c.guide.related,...c.guide.shortcuts])assert.ok(first.links.includes(entry.href));
   await p.screenshot({path:out+'/'+key+'.png'});
   result.items.push({path:c.path,...first});
   if(c.guide.mode==='catalog'){
     await p.locator('.ped-show-catalog').tap();const status=p.locator('#catalog-results [role=status]');
     await status.waitFor();
     const size=catalog.filter(r=>r.type===c.type&&(c.type==='pk'||r.direction==='predmety')).length;
     assert.ok((await status.innerText()).includes('Найдено программ: '+size));
     result.counts[c.path]=size;await p.locator('.ped-show-catalog').tap();
   }
   if(c.type==='pk'){
    for(const h of ['72','108']){
     await p.locator('.ped-filter-toggle').tap();
     await p.getByLabel('Объём',{exact:true}).selectOption(h);
     await p.getByRole('button',{name:'Показать программы'}).tap();
     const expected=catalog.filter(r=>r.type==='pk'&&r.hours===h);
     const summary=await p.locator('#catalog-results [role=status]').innerText();
     assert.ok(summary.includes('Найдено программ: '+expected.length));
     assert.deepEqual(await p.locator('main .ped-program-link').evaluateAll(list=>list.map(a=>a.pathname.split('/').pop())),expected.slice(0,24).map(r=>r.slug));
     result.counts[h]=expected.length;await p.locator('.ped-show-catalog').tap();
    }
   }
  }
  for(const path of ['/','/kontakty','/o-proekte','/dokumenty','/programmy/'+pages[0].programIds[0],'/politika','/soglasie','/spasibo'])await inspect(path);
  result.cookies=(await ctx.cookies()).length;
  assert.equal(result.failures.length,0);await installed();result.verified=true;
 }finally{
  await browser.close();
  fs.writeFileSync(out+'/results.json',JSON.stringify(result,null,2));
  console.log('Seven sections',result.items.length,'page checks',result.audit.length,'errors',result.failures.length,'counts',JSON.stringify(result.counts));
 }
})().catch(e=>{console.error(e.message.slice(0,240));process.exitCode=1});

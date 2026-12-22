const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright-core');
const base='https://pedagog-expert.ru';
const revision=process.env.EXPECTED_REVISION;
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/directions-20261222-5a05006');
assert.equal(revision,'5a0500601ccdddad9edf71878c839d3acac04fce');
const out='mobile-landing-evidence';
fs.mkdirSync(out,{recursive:true});
const all=require('../data/direction-guides.json'),pages=all;
const pairs=all.filter(c=>c.type==='pk');
assert.equal(pairs.length,5);
assert.equal(new Set(pages.flatMap(c=>c.programIds)).size,102);
assert.equal(pages.flatMap(c=>c.faq).length,40);
assert.equal(pages.flatMap(c=>c.guide.groups).length,29);
assert.deepEqual(pages.map(c=>c.programIds.length),[5,6,2,2,17,8,18,21,8,15]);
const qs=['скорочтения','ментальная арифметика','художественно','художественно','моторики','английского языка','дефектология','сурдопедагогика','информатики','мастер производственного обучения'];
const result={base,revision,items:[],failures:[],links:{},taps:[],search:[],answers:0};
const slug=c=>c.path.slice(1).replaceAll('/','-');
async function get(href){
 const url=new URL(href,base);
 assert.equal(url.origin,base);
 for(let i=1;i<=3;i++){
  try{
   const r=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
   assert.equal(r.status,200,href);
   return await r.text();
  }catch(e){if(i===3)throw e;await new Promise(s=>setTimeout(s,1200*i))}
 }
}
async function installed(){assert.equal((await get('/deployment-revision.txt')).trim(),revision)}
(async()=>{
await installed();
assert.match(await get('/robots.txt'),/^Disallow:\s*\/\s*$/mi);
result.disallow=true;
result.photoChecks={};
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
for(const name of new Set(pages.map(x=>x.guide.photo))){
 const img='/images/'+name+'-640.webp';
 const expected=hash(fs.readFileSync('public'+img));
 for(let n=0;n<3;n++){
  try{
   const r=await fetch(base+img,{redirect:'error',signal:AbortSignal.timeout(15000)});
   assert.equal(r.status,200);
   const digest=hash(Buffer.from(await r.arrayBuffer()));
   assert.equal(digest,expected,img);
   result.photoChecks[img]=digest;
   console.log('Photo exact match',img);
   break;
  }catch(e){console.log('Photo check failed',img,e.message.slice(0,90));if(n===2)throw e}
 }
}
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
try{
for(const [width,height] of [[360,800],[430,932],[390,844]]){
 const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},deviceScaleFactor:1,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.route('**/*',route=>{const r=route.request();if(new URL(r.url()).origin!==base||r.headers()['next-router-prefetch']||!['GET','HEAD'].includes(r.method()))return route.abort();return route.continue()});
 const page=await ctx.newPage();
 page.on('requestfailed',r=>{if(['document','image','stylesheet','script'].includes(r.resourceType()))console.log('Request failed',new URL(r.url()).pathname,r.failure()?.errorText)});
 page.on('response',r=>{if(r.request().resourceType()==='image'&&r.status()!==200)console.log('Image HTTP',r.status(),new URL(r.url()).pathname)});
 page.on('pageerror',e=>result.failures.push([width,'pageerror',String(e).slice(0,100)]));
 for(const c of pages){
  const res=await page.goto(base+c.path,{waitUntil:'domcontentloaded',timeout:75000});
  const slugfile=slug(c)+'-'+width;
  console.log(slugfile,res.status());
  if(res.status()!==200 || res.url()!==base+c.path){result.failures.push([c.path,width,res.status(),(await page.locator('body').innerText()).slice(0,200)]);continue}
  const art=page.locator('main').filter({has:page.locator('#vybor')});
  await art.locator('img').first().waitFor({timeout:8000});
  console.log('Decode',await art.locator('img').first().evaluate(el=>el.currentSrc));
  await page.waitForFunction(()=>document.querySelector('main img')?.complete,null,{timeout:24000});
  await art.locator('img').first().evaluate(el=>el.decode());
  await page.waitForFunction(()=>document.fonts.status==='loaded',null,{timeout:22000});
  await page.screenshot({path:path.join(out,slugfile+'.png')});
  const check=await art.evaluate((el)=>{
    const one=s=>el.querySelector(s),list=s=>Array.from(el.querySelectorAll(s));
    const ld=list('script[type="application/ld+json"]').flatMap(x=>JSON.parse(x.textContent)['@graph']||[]);
    const find=t=>ld.find(x=>x['@type']===t);
    const jumps=list('a[href^="#"]').filter(a=>!document.getElementById(a.hash.slice(1))).map(a=>a.hash);
    const narrow=innerWidth<600?list('nav, .ped-contact-methods, .ped-intro div:has(>a.ped-button)').filter(n=>n.closest('#vybor,.ped-intro,.ped-help-section')||n.classList.contains('ped-link-grid')).filter(n=>{
      const boxes=[...n.querySelectorAll('a')].map(a=>a.getBoundingClientRect());
      return boxes.some((r,i)=>Math.abs(r.width-n.getBoundingClientRect().width)>2||i&&r.top<boxes[i-1].bottom-1);
    }).map(n=>n.getAttribute('aria-label')||n.className):[];
    return {
     badge:one('.ped-intro h1')?.previousElementSibling?.textContent.replace(/\s+/g,' '),
     groups:list('#vybor section[aria-labelledby]').map(a=>a.id),
     h1:list('h1').map(e=>e.textContent),title:document.title,
     canon:document.querySelector('link[rel=canonical]')?.href,robots:document.querySelector('meta[name=robots]')?.content,
     description:document.querySelector('meta[name=description]')?.content,
     items:list('.ped-program-link').map(a=>a.getAttribute('href')),faq:list('.ped-faq details').length,links:list('a[href^="/"]').map(a=>a.getAttribute('href')),
     schema:find('ItemList')?.itemListElement.map(v=>v.url),schemaFaq:find('FAQPage')?.mainEntity.length,
     images:list('img').every(x=>x.complete&&x.naturalWidth>0),jumps,narrow,overflow:document.documentElement.scrollWidth-innerWidth,
     inside:list('p,h1,h2,h3,a,span,summary').filter(x=>x.clientWidth>0&&x.scrollWidth>x.clientWidth+3).map(x=>x.textContent.slice(0,36)),
     phone:one('.ped-contact-methods [href^="tel:"]')?.getAttribute('href'),email:one('.ped-contact-methods [href^="mailto:"]')?.getAttribute('href')?.split('?')[0],
     bad:/₽|рублей|\bCRM\b|демонстрационн(?:ый сайт|ая версия|ая страниц|ый режим)|локальный просмотр|партн[её]р(?:ская программ| по обучению)|заявки не|(^|[^А-ЯЁ])ПК(?=$|[^А-ЯЁ])/u.test(el.innerText)||!!one('form:not([role="search"])'),
    }
  });
  const row={path:c.path,width,status:res.status(),header:res.headers()['x-robots-tag'],...check};
  result.items.push(row);
  expect(/nofollow/i.test(check.robots)&&/nofollow/i.test(row.header),true,'nofollow');expect(await page.evaluate(()=>innerWidth)===width,true,'viewport');
  function expect(act,exp,label){if(JSON.stringify(act)!==JSON.stringify(exp)) result.failures.push([c.path,width,label,JSON.stringify(act)?.slice(0,90)])}
  expect(check.groups,c.guide.groups.map(g=>g.id),'groups');
  expect(check.badge?.includes(c.type==='pk'?'Удостоверение':'Диплом'),true,'document');
  expect(await art.locator('.ped-intro .ped-text-link').getAttribute('href'),c.guide.related[0].href,'type switch');
  expect(check.h1,[c.title],'h1');expect(check.canon,'https://pedagog-expert.ru'+c.path,'canonical');
  expect(check.description,c.description,'metadata');expect(check.title.includes(c.seoTitle),true,'title');
  expect(/noindex/i.test(check.robots),true,'noindex');expect(/noindex/i.test(row.header),true,'header');
  expect(check.items,c.programIds.map(x=>'/programmy/'+x),'cards');expect(check.schema,check.items.map(x=>'https://pedagog-expert.ru'+x),'schema');
  expect(check.faq,c.faq.length,'faq');expect(check.schemaFaq,c.faq.length,'schemaFaq');
  expect([check.images,check.jumps,check.narrow,check.overflow,check.inside,check.bad],[true,[],[],0,[],false],'display');
  expect([check.phone,check.email],['tel:+74991112878','mailto:info@pedagog-expert.ru'],'contacts');
  for(const l of [...c.guide.related,...c.guide.shortcuts])expect(check.links.includes(l.href),true,l.href);
  if(width===390){
    for(const detail of await art.locator('.ped-faq details').all()){
      await detail.locator('summary').click();result.answers++;expect(await detail.locator('p').isVisible(),true,'expand FAQ');
      await detail.locator('summary').click();
    }
    const help=art.locator('.ped-contact-methods');
    await help.scrollIntoViewIfNeeded();
    await help.screenshot({path:path.join(out,slugfile+'-contacts.png')});
    await page.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';scrollTo(0,0)});
    await art.locator('a[href="#vybor"]').click();await page.waitForURL(base+c.path+'#vybor',{timeout:7000});
    expect(new URL(page.url()).hash,'#vybor','CTA');
    await page.waitForFunction(()=>Math.abs(document.getElementById('vybor').getBoundingClientRect().top)<70,null,{timeout:6500});
    await page.screenshot({path:path.join(out,slugfile+'-nav.png')});
    if(c.guide.groups.length>1){
      const id=c.guide.groups[0].id;
      await art.locator('a[href="#'+id+'"]').click();
      await page.waitForFunction(h=>location.hash==='#'+h,id);
      await page.waitForFunction(h=>Math.abs(document.getElementById(h).getBoundingClientRect().top)<60,id,{timeout:8000});
    }
    await page.screenshot({path:path.join(out,slugfile+'-cards.png')});
  }
 }
 const navPage=page;
 async function follow(locator,href,tag){
   await locator.waitFor({state:'visible',timeout:12000});
   await locator.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await locator.evaluate(el=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const hit=await locator.evaluate(el=>{
     const b=el.getBoundingClientRect();
     const a=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('a');
     return a?.getAttribute('href');
   });
   assert.equal(hit,href,tag+' hit target '+hit);
   await locator.tap({timeout:6000});
   await page.waitForURL(base+href,{waitUntil:'commit',timeout:11500});
   await page.locator('main h1').first().waitFor();
   console.log('Tap OK',tag,new URL(page.url()).pathname);
 }
 async function attempt(tag,func){
   try{await func()}
   catch(e){
     console.log('navigation failed',tag,navPage.url(),e.message.slice(0,320));
     result.failures.push([tag,navPage.url(),e.message.slice(0,220)]);
     await page.screenshot({path:path.join(out,tag+'-error.png')}).catch(()=>{});
   }
 }
 if(width===390){
   for(const c of pages){
     await attempt(slug(c),async()=>{
       await page.goto(base+c.path,{waitUntil:'load'});
       const query=qs[pages.indexOf(c)];
       const search=page.locator('main form[role=search]');
       const cards=page.locator('main .ped-program-link');
       const ids=()=>cards.evaluateAll(arr=>arr.map(a=>a.getAttribute('href').split('/').at(-1)));
       await page.waitForLoadState('networkidle',{timeout:10000}).catch(()=>{});
       await search.locator('input').fill(query);
       await search.locator('button').tap();
       await page.locator('#catalog-results').waitFor({timeout:10000});
       const hits=await ids();
       assert.ok(hits.length>0&&hits.every(k=>c.programIds.includes(k)),query);
       assert.equal(new URL(page.url()).pathname,c.path);
       await page.getByRole('button',{name:'Очистить запрос'}).tap();
       await page.locator('#vybor #'+c.guide.groups[0].id).waitFor({timeout:10000});
       assert.deepEqual(await ids(),c.programIds);
       assert.equal(new URL(page.url()).search,'');
       result.search.push({path:c.path,query,hits,cleared:true});
       const target='/programmy/'+c.programIds[0];
       await follow(page.locator('main .ped-program-link h3').first(),target,slug(c)+'-card');
       await follow(page.locator('main .ped-crumbs a[href="'+c.path+'"]').first(),c.path,slug(c)+'-back');
       result.taps.push({from:c.path,to:target,returned:true});
     });
   }
   for(const c of pairs){
     await attempt('switch-'+slug(c),async()=>{
       const other=all.find(x=>x.path===c.guide.related[0].href);
       assert.equal(other.guide.related[0].href,c.path);
       await page.goto(base+c.path);
       for(const dest of [other,c]){
         const link=page.locator('main .ped-intro .ped-text-link');
         const first=await page.locator('main a[href="#vybor"]').boundingBox(),second=await link.boundingBox();
         assert.ok(first&&second&&second.y>=first.y+first.height-1&&Math.abs(first.width-second.width)<2);
         await follow(link,dest.path,'switch');
         await page.locator('main h1').filter({hasText:dest.title}).waitFor({timeout:9000});
         result.taps.push({switch:dest.path});
       }
     });
   }
   for(const c of pages.filter(x=>x.guide.shortcuts.length)){
     await attempt('extra-'+slug(c),async()=>{
       const direct=c.guide.shortcuts[0].href;
       await page.goto(base+c.path,{waitUntil:'load'});
       await follow(page.locator('#vybor a[href="'+direct+'"]').first(),direct,'extra');
       if(direct.includes('#'))await page.locator('#'+direct.split('#')[1]).waitFor({timeout:11000});
       result.taps.push({direct});
     });
   }
 }
 await ctx.close();
}
const links=new Set(result.items.flatMap(item=>item.links.map(x=>x.split('#')[0])));
links.add('/programmy');
for(const c of pages){
 links.add('/'+c.path.split('/')[1]);
 for(const href of c.guide.also)links.add(href);
}
for(const href of links){
 const body=await get(href);
 result.links[href]=200;
 for(const c of pages)if(c.programIds.some(s=>href==='/programmy/'+s)||href==='/'+c.path.split('/')[1]||href===c.parent||c.guide.also.includes(href)){
  assert.ok(body.includes('href="'+c.path+'"'),'Return link missing '+href+' to '+c.path);
 }
}
await installed();
result.verified=result.failures.length===0;
assert.equal(result.items.length,30);
assert.equal(result.taps.length,26);
assert.equal(result.search.length,10);
assert.equal(result.answers,40);
}finally{
 await browser.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
 console.log('checks',result.items.length,'links',Object.keys(result.links).length,'taps',result.taps.length,'issues',result.failures.length,JSON.stringify(result.failures.slice(0,3)));
 if(result.failures.length)process.exitCode=1;
}
})().catch(e=>{console.error(e.message.slice(0,420));process.exitCode=1});

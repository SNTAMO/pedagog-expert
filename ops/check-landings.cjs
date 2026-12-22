const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright-core');
const base='https://pedagog-expert.ru';
const revision=process.env.EXPECTED_REVISION;
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/wave2-20261222-fa20c53');
assert.equal(revision,'fa20c5301c2310a5bb9fb953a7b2a3323c429b9a');
const out='mobile-landing-evidence';
fs.mkdirSync(out,{recursive:true});
const all=require('../data/collections.json'),pages=all.slice(15);
const pairs=all.slice(13).filter(c=>c.type==='pk');
assert.equal(pairs.length,11);
assert.equal(new Set(pages.flatMap(c=>c.programIds)).size,75);
assert.equal(pages.flatMap(c=>c.faq).length,88);
assert.deepEqual(pages.map(c=>c.programIds.length),[4,3,5,5,4,2,3,2,4,2,2,2,3,4,3,3,4,3,4,4,5,4]);
const result={base,revision,items:[],failures:[],links:{},taps:[]};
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
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true});
try{
for(const [width,height] of [[360,800],[430,932],[390,844]]){
 const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},deviceScaleFactor:1,locale:'ru-RU',reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.route('**/*',route=>{const r=route.request();if(new URL(r.url()).origin!==base||r.headers()['next-router-prefetch']||!['GET','HEAD'].includes(r.method()))return route.abort();return route.continue()});
 const page=await ctx.newPage();
 page.on('pageerror',e=>result.failures.push([width,'pageerror',String(e).slice(0,100)]));
 for(const c of pages){
  const res=await page.goto(base+c.path,{waitUntil:'domcontentloaded',timeout:75000});
  const slugfile=slug(c)+'-'+width;
  console.log(slugfile,res.status());
  if(res.status()!==200 || res.url()!==base+c.path){result.failures.push([c.path,width,res.status(),(await page.locator('body').innerText()).slice(0,200)]);continue}
  const art=page.locator('main').filter({has:page.locator('#vybor')});
  await art.locator('img').first().waitFor({timeout:8000});
  await art.locator('img').first().evaluate(el=>el.decode());
  await page.evaluate(()=>document.fonts.ready);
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
     h1:list('h1').map(e=>e.textContent),title:document.title,
     canon:document.querySelector('link[rel=canonical]')?.href,robots:document.querySelector('meta[name=robots]')?.content,
     description:document.querySelector('meta[name=description]')?.content,
     items:list('.ped-program-link').map(a=>a.getAttribute('href')),faq:list('.ped-faq details').length,links:list('a[href^="/"]').map(a=>a.getAttribute('href')),
     schema:find('ItemList')?.itemListElement.map(v=>v.url),schemaFaq:find('FAQPage')?.mainEntity.length,
     images:list('img').every(x=>x.complete&&x.naturalWidth>0),jumps,narrow,overflow:document.documentElement.scrollWidth-innerWidth,
     inside:list('p,h1,h2,h3,a,span,summary').filter(x=>x.clientWidth>0&&x.scrollWidth>x.clientWidth+3).map(x=>x.textContent.slice(0,36)),
     phone:one('.ped-contact-methods [href^="tel:"]')?.getAttribute('href'),email:one('.ped-contact-methods [href^="mailto:"]')?.getAttribute('href')?.split('?')[0],
     bad:/₽|рублей|\bCRM\b|демонстрационн(?:ый сайт|ая версия|ая страниц|ый режим)|локальный просмотр|партн[её]р(?:ская программ| по обучению)|заявки не|(^|[^А-ЯЁ])ПК(?=$|[^А-ЯЁ])/u.test(el.innerText)||!!one('form'),
    }
  });
  const row={path:c.path,width,status:res.status(),header:res.headers()['x-robots-tag'],...check};
  result.items.push(row);
  expect(/nofollow/i.test(check.robots)&&/nofollow/i.test(row.header),true,'nofollow');expect(await page.evaluate(()=>innerWidth)===width,true,'viewport');
  function expect(act,exp,label){if(JSON.stringify(act)!==JSON.stringify(exp)) result.failures.push([c.path,width,label,JSON.stringify(act)?.slice(0,90)])}
  expect(check.h1,[c.title],'h1');expect(check.canon,'https://pedagog-expert.ru'+c.path,'canonical');
  expect(check.description,c.description,'metadata');expect(check.title.includes(c.title),true,'title');
  expect(/noindex/i.test(check.robots),true,'noindex');expect(/noindex/i.test(row.header),true,'header');
  expect(check.items,c.programIds.map(x=>'/programmy/'+x),'cards');expect(check.schema,check.items.map(x=>'https://pedagog-expert.ru'+x),'schema');
  expect(check.faq,c.faq.length,'faq');expect(check.schemaFaq,c.faq.length,'schemaFaq');
  expect([check.images,check.jumps,check.narrow,check.overflow,check.inside,check.bad],[true,[],[],0,[],false],'display');
  expect([check.phone,check.email],['tel:+74991112878','mailto:info@pedagog-expert.ru'],'contacts');
  for(const l of c.guide.related)expect(check.links.includes(l.href),true,l.href);
  if(width===390){
    for(const detail of await art.locator('.ped-faq details').all()){
      await detail.locator('summary').click();expect(await detail.locator('p').isVisible(),true,'expand FAQ');
      await detail.locator('summary').click();
    }
    const help=art.locator('.ped-contact-methods');
    await help.scrollIntoViewIfNeeded();
    await help.screenshot({path:path.join(out,slugfile+'-contacts.png')});
    await page.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';scrollTo(0,0)});
    await art.locator('a[href="#vybor"]').click();await page.waitForURL(base+c.path+'#vybor',{timeout:7000});
    expect(new URL(page.url()).hash,'#vybor','CTA');
    if(c.guide.groups.length>1){
      const id=c.guide.groups[1].id;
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
       const target='/programmy/'+c.programIds[0];
       await follow(page.locator('main .ped-program-link h3').first(),target,slug(c)+'-card');
       await follow(page.locator('main a[href="'+c.path+'"]').first(),c.path,slug(c)+'-back');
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
   for(const c of [pages[18],pages[21]]){
     await attempt('direct-'+slug(c),async()=>{
       await page.goto(base+c.path);
       const target=c.guide.related[0].href;
       await follow(page.locator('main a[href="'+target+'"]').first(),target,'direct');
       result.taps.push({direct:target});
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
 for(const c of pages)if(c.programIds.some(s=>href==='/programmy/'+s)||href==='/'+c.path.split('/')[1]||href===c.parent||href==='/programmy'||c.guide.also.includes(href)){
  assert.ok(body.includes('href="'+c.path+'"'),'Return link missing '+href+' to '+c.path);
 }
}
await installed();
result.verified=result.failures.length===0;
assert.equal(result.items.length,66);
assert.equal(result.taps.length,46);
}finally{
 await browser.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
 console.log('checks',result.items.length,'links',Object.keys(result.links).length,'taps',result.taps.length,'issues',result.failures.length,JSON.stringify(result.failures.slice(0,3)));
 if(result.failures.length)process.exitCode=1;
}
})().catch(e=>{console.error(e.message.slice(0,420));process.exitCode=1});

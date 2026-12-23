'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const site=path.resolve(__dirname,'..'),dir=path.join(site,'site-icons-evidence');
const base='https://pedagog-expert.ru', rev='ec0431b34a568829165f37a82f473af1cbebbb1a';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_REPOSITORY,'SNTAMO/pedagog-expert');
assert.equal(process.env.GITHUB_REF,'refs/heads/audit/icons-20261223-ec0431b');
fs.mkdirSync(dir,{recursive:true});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function retry(action){
 for(let i=1;i<=3;i++){
  try{return await action()}catch(err){if(i===3)throw err;await wait(1500*i)}
 }
}
async function read(url){
 assert.ok(/^\/[a-z0-9.\/-]*$/.test(url)&&!url.includes('..')&&!url.includes('//'));
 return await retry(async()=>{
   const r=await fetch(base+url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(23000)});
   assert.equal(r.status,200,url+' HTTP '+r.status);
   const html=await r.text();
   if(url.startsWith('/programmy/'))assert.match(r.headers.get('x-robots-tag')||'',/\bnoindex\b/i);
   return html;
 });
}
async function revision(){
 assert.equal((await read('/deployment-revision.txt')).trim(),rev);
 assert.match(await read('/robots.txt'),/^Disallow:\s*\/\s*$/mi);
 console.log('Verified revision and robots.txt',rev);
}
const crypto=require('node:crypto');
const svg=fs.readFileSync('public/images/ped-icons.svg');
const ids=[...svg.toString('utf8').matchAll(/<symbol id="([a-z]+)"/g)].map(s=>s[1]);
assert.equal(ids.length,19);assert.equal(new Set(ids).size,19);
const asset='/images/ped-icons.svg';
async function checkSprite(){
 return retry(async()=>{
  const r=await fetch(base+asset,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(23000)});
  assert.equal(r.status,200);
  assert.match(r.headers.get('content-type')||'',/^image\/svg\+xml/i);
  const received=Buffer.from(await r.arrayBuffer());
  assert.ok(received.equals(svg),'Unexpected sprite content');
  return {symbols:ids,bytes:received.length,sha256:crypto.createHash('sha256').update(received).digest('hex')};
 });
}
const data=require(path.join(site,'data/programs.json')),photos=require(path.join(site,'src/components/course-photos.json'));
const metrics={pages:0,pk:0,pp:0,linkedTopics:0,admissions:0,hoursPending:0,qualifiedTitles:0,images:new Set()};
const plain=s=>s.replace(/<[^>]*>/g,'').replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
async function check(p){
 const url='/programmy/'+p.slug;
 const html=await read(url);
 const hero=html.match(/<section[^>]*data-program-hero="(pk|pp)"[^>]*>[\s\S]*?<\/section>/);
 assert.ok(hero,url);assert.equal(hero[1],p.type);
 const icons=[...html.matchAll(/<svg class="ped-icon[^"]*"[^>]*>[\s\S]*?<\/svg>/g)];
 assert.ok(icons.length>=6,url);
 for(const [icon] of icons){
  const name=icon.match(/<use href="\/images\/ped-icons\.svg#([a-z]+)">/)?.[1];
  assert.ok(ids.includes(name)&&icon.includes('aria-hidden="true"')&&icon.includes('focusable="false"'),url);
 }
 const names=[...hero[0].matchAll(/<use href="\/images\/ped-icons\.svg#([a-z]+)">/g)].map(m=>m[1]);
 const expected=[p.type==='pk'?'book':'diploma','clock','clock',...(p.formatLabel?['laptop']:[]),'certificate','topics'];
 assert.deepEqual(names,expected,url);
 const s=hero[0],h1=s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1];
 assert.equal(plain(h1),plain(p.title),url);
 if(h1.includes('<span'))metrics.qualifiedTitles++;
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.match(html,/<meta name="robots" content="[^"]*noindex/);
 assert.ok(html.includes('id="inquiry-dialog"')&&s.includes('data-inquiry-trigger="program"'));
 assert.ok(s.includes('data-training="'+p.type+'"'));
 const short=plain(s);
 assert.ok(short.includes(p.formatLabel)&&short.includes(p.document),url);
 if(/\d/.test(p.hours))assert.ok(s.includes(p.hours+' ак. ч.'),url);
 else{assert.ok(s.includes('Объём уточняется'));metrics.hoursPending++}
 if(p.topics.length===1&&p.topics[0].includes('уточня')){
  assert.ok(s.includes('href="#postuplenie"')&&html.includes('id="postuplenie"'));metrics.admissions++;
 }else{
  assert.ok(s.includes('href="#soderzhanie"')&&html.includes('id="soderzhanie"')&&short.includes(p.topics.length+' тем'),url);metrics.linkedTopics++;
 }
 const photo=s.match(/<img\b[^>]+>/g);assert.equal(photo.length,1);
 const src='/images/education/'+photos[url][0]+'.webp';
 assert.ok(photo[0].includes('src="'+src+'"')&&photo[0].includes('loading="eager"')&&photo[0].includes('fetchPriority="high"'));
 assert.ok(fs.existsSync(path.join(site,'public',src)));metrics.images.add(src);
 assert.ok(html.includes('property="og:image" content="https://pedagog-expert.ru'+src+'"'));
 metrics.pages++;metrics[p.type]++;
}

(async()=>{
 await revision();
 const sprite=await checkSprite();
 console.log('Exact SVG match',sprite);
 const errors=[],checked=[];
 assert.equal(data.length,518);
 assert.equal(new Set(data.map(p=>p.slug)).size,518);
 let index=0;
 await Promise.all(Array.from({length:3},async()=>{
   while(index<data.length){
    const p=data[index++];
    try{await check(p);checked.push(p.slug)}
    catch(e){errors.push({slug:p.slug,error:e.message.slice(0,200)})}
    if(checked.length%100===0)console.log('Courses verified',checked.length);
    await wait(130);
   }
 }));
 const results={rev,sprite,...metrics,images:metrics.images.size,errors};
 console.log(JSON.stringify({...results,errors:errors.slice(0,5)}));
 fs.writeFileSync(path.join(dir,'html.json'),JSON.stringify({...results,checked},null,2));
 await revision();
 assert.equal(errors.length,0);
 assert.equal(metrics.pages,518);assert.equal(metrics.images.size,data.length);
})().catch(e=>{console.error(e.stack.slice(0,480));process.exitCode=1});

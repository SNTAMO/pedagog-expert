"""Read the public rendered pages once, on the Actions runner. No forms, credentials or redirects."""
from pathlib import Path
import os,time,re,ssl,http.client,threading,json,hashlib,gzip,concurrent.futures as futures
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
assert os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('GITHUB_REPOSITORY')=='SNTAMO/pedagog-expert'
host='pedagog-expert.ru'
origin='https://'+host
version=os.environ['RELEASE']
assert re.fullmatch('[a-f0-9]{40}',version)
out=Path('seo-public')
out.mkdir(exist_ok=True)
state=threading.local()
stop=threading.Event()
ctx=ssl.create_default_context()
def read(path,tries=3,keep=False):
    assert path.startswith('/') and not path.startswith('//') and '..' not in path
    errors=[]
    for i in range(tries):
        if stop.is_set(): raise RuntimeError('Stop on rate limit')
        try:
            start=time.monotonic()
            if getattr(state,'conn',None) is None:
                state.conn=http.client.HTTPSConnection(host,timeout=10,context=ctx)
            state.conn.request('GET',path,headers={'User-Agent':'PedagogExpert/1.0 (owner SEO acceptance)','Accept-Encoding':'gzip','Accept':'text/html,application/xml,*/*'})
            r=state.conn.getresponse()
            ttfb=round(1000*(time.monotonic()-start))
            if r.status==429:
                stop.set()
                raise RuntimeError('HTTP 429')
            raw=r.read(3000000)
            if len(raw)>=3000000 or r.status in (502,503,504):raise ValueError('response')
            body=gzip.decompress(raw) if r.getheader('Content-Encoding')=='gzip' else raw
            if len(body)>6000000:raise ValueError('limit')
            info=dict(path=path,status=r.status,ms=round(1000*(time.monotonic()-start)),ttfb=ttfb,bytes=len(raw),decoded=len(body),
                      sha256=hashlib.sha256(body).hexdigest(),errors=errors)
            for name in ['X-Robots-Tag','Content-Type','Cache-Control','Content-Encoding','Location','Strict-Transport-Security']:
                info[name.lower()]=(r.getheader(name) or '').split('?')[0][:250]
            if keep and r.status==200:
                filename=hashlib.sha256(path.encode()).hexdigest()[:20]+'.gz'
                (out/filename).write_bytes(gzip.compress(body,compresslevel=4))
                info['file']=filename
            return info,body
        except (OSError,ValueError,http.client.HTTPException) as e:
            errors.append(type(e).__name__)
            if getattr(state,'conn',None):state.conn.close()
            state.conn=None
            time.sleep(.75*(i+1))
        finally: time.sleep(.25)
    return dict(path=path,status=0,errors=errors),b''
def revision():
    res,body=read('/deployment-revision.txt')
    assert res['status']==200 and body.decode().strip()==version,'unexpected production revision'
def dump(name,data):
    (out/name).write_text(json.dumps(data,ensure_ascii=False,indent=1))
checks=[]
def verify_home(path):
    revision()
    row,raw=read(path)
    text=raw.decode('utf8','replace')
    info={'path':path,'unix':time.time(),'status':row['status'],'robots':row.get('x-robots-tag'),'meta':bool(re.search('<meta [^>]*name="robots"[^>]*content="[^"]*noindex',text,re.I)),'icon':'href="/favicon.svg"' in text,'errors':row.get('errors')}
    checks.append(info)
    dump('home.json',checks)
    print(info,flush=True)
    assert info['status']==200 and info['meta'] and info['icon'] and 'noindex' in (info['robots'] or '')
verify_home('/')
verify_home('/?utm_source=ownercheck')
site,xml=read('/sitemap.xml',keep=True)
assert site['status']==200 and b'<!DOCTYPE' not in xml
paths=[]
for node in ET.fromstring(xml).findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc'):
    u=urlsplit(node.text)
    assert u.scheme=='https' and u.netloc==host and not u.query and not u.fragment
    assert re.fullmatch(r'/[a-z0-9/-]*',u.path or '/')
    paths.append(u.path or '/')
assert 0<len(paths)<=750
extras=['/favicon.svg','/politika','/soglasie','/spasibo','/author/redakciya','/uslugi','/robots.txt','/llms.txt','/llms-full.txt','/favicon.ico','/opengraph-image','/yandex_3a83d798aeba4f8c.html','/preview/blog/pk-ili-perepodgotovka','/blog/udostoverenie-o-povyshenii-kvalifikatsii','/seo-check-missing-20261228','/staryy-adres-primer','/uslugi/to-velosipeda','/programmy/stranica/1','/programmy/','/programmy?q=matematika','/programmy?utm_source=ownercheck','/blog/stranica/1']
dump('scope.json',dict(release=version,sitemap=site,urls=paths,extras=extras))
work=list(dict.fromkeys(extras+paths))
rows=[]
with futures.ThreadPoolExecutor(max_workers=3) as pool:
    def task(p):return read(p,keep=True)[0]
    for res in pool.map(task,work):
        rows.append(res)
        if len(rows)%40==0:
            print('Read',len(rows),'of',len(work),'unconfirmed',sum(not x['status'] for x in rows),flush=True)
            dump('urls.json',rows)
dump('urls.json',rows)
verify_home('/')
verify_home('/?utm_source=ownercheck')
verify_home('/')
revision()
dump('verified.json',dict(release=version,checked=len(rows),sitemap=len(paths),unconfirmed=sum(not x['status'] for x in rows)))
print('Done',len(rows))

from collections import Counter
from urllib.parse import urljoin
from html.parser import HTMLParser
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta={};self.tags=[];self.links=set();self.h1=0;self.icon=False;self.canon=''
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta': self.meta[a.get('property') or a.get('name')]=a.get('content','')
        if tag=='link' and a.get('rel')=='icon':self.icon=a.get('href')=='/favicon.svg'
        if tag=='link' and a.get('rel')=='canonical':self.canon=a.get('href','')
        if tag=='h1': self.h1+=1
        if tag=='a' and a.get('href'):
            u=urlsplit(urljoin(origin+p,a['href']))
            if u.hostname==host:self.links.add(u.path or '/')
by={r['path']:r for r in rows}
def body(p):return gzip.decompress((out/by[p]['file']).read_bytes()).decode('utf8')
assert len(set(paths))==len(paths)==621
assert re.search(r'Disallow:\s*/\s*\n',body('/robots.txt'))
assert by['/uslugi']['status']==308 and urlsplit(by['/uslugi']['location']).path=='/programmy'
assert all(by[p]['status']==404 for p in ['/staryy-adres-primer','/preview/blog/pk-ili-perepodgotovka','/blog/udostoverenie-o-povyshenii-kvalifikatsii'])
assert all(by[p]['status']==200 and by[p]['content-type'].startswith('image/') for p in ['/favicon.svg','/favicon.ico'])
graph={};catalog=Counter();courses=set();titles=set();descriptions=set()
for p in paths:
    row=by[p]
    assert row['status']==200 and 'noindex' in row['x-robots-tag'],p
    html=body(p)
    doc=Page();doc.feed(html);doc.close()
    assert doc.icon and doc.h1==1 and 'noindex' in doc.meta.get('robots',''),p
    assert doc.canon.rstrip('/')==doc.meta.get('og:url','').rstrip('/')==(origin+p).rstrip('/'),p
    titles.add(re.search(r'<title>(.*?)</title>',html,re.S).group(1))
    descriptions.add(doc.meta['description'])
    graph[p]=doc.links
    nodes=[]
    for txt in re.findall(r'<script type="application/ld\+json">(.+?)</script>',html,re.S):
        d=json.loads(txt)
        nodes.extend(d.get('@graph',[d]))
    assert nodes and (p=='/' or any(x['@type']=='BreadcrumbList' for x in nodes)),p
    if p.startswith('/programmy/p'):
        assert len([x for x in nodes if x['@type']=='Course' and x['url']==origin+p])==1,p
        courses.add(p)
    if p=='/programmy' or p.startswith('/programmy/stranica/'):
        for li in next(x for x in nodes if x['@type']=='ItemList')['itemListElement']:
            dest=urlsplit(li['url']).path
            assert dest in doc.links
            catalog[dest]+=1
q=['/'];depth={'/':0}
for p in q:
    for k in graph.get(p,set()):
        if k not in depth:depth[k]=depth[p]+1;q.append(k)
assert len(titles)==len(descriptions)==621
assert set(catalog)==courses and len(courses)==518 and max(catalog.values())==1
dist=Counter(depth.get(p,-1) for p in paths)
dump('seo.json',dict(release=version,noindex=len(paths),http200=len(paths),depths=dist,programs=len(courses),titles=len(titles),descriptions=len(descriptions),catalog=len(catalog),favicon=True,robots=True))
assert -1 not in dist and max(dist)==3

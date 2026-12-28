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
        finally: time.sleep(.55)
    return dict(path=path,status=0,errors=errors),b''
def revision():
    res,body=read('/deployment-revision.txt')
    assert res['status']==200 and body.decode().strip()==version,'unexpected production revision'
def dump(name,data):
    (out/name).write_text(json.dumps(data,ensure_ascii=False,indent=1))
revision()
site,xml=read('/sitemap.xml',keep=True)
assert site['status']==200 and b'<!DOCTYPE' not in xml
paths=[]
for node in ET.fromstring(xml).findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc'):
    u=urlsplit(node.text)
    assert u.scheme=='https' and u.netloc==host and not u.query and not u.fragment
    assert re.fullmatch(r'/[a-z0-9/-]*',u.path or '/')
    paths.append(u.path or '/')
assert 0<len(paths)<=750
extras=['/politika','/soglasie','/spasibo','/author/redakciya','/uslugi','/robots.txt','/llms.txt','/llms-full.txt','/favicon.ico','/opengraph-image','/yandex_3a83d798aeba4f8c.html','/preview/blog/pk-ili-perepodgotovka','/blog/udostoverenie-o-povyshenii-kvalifikatsii','/seo-check-missing-20261228','/staryy-adres-primer','/uslugi/to-velosipeda','/programmy/stranica/1','/programmy/','/programmy?q=matematika','/programmy?utm_source=ownercheck','/blog/stranica/1']
dump('scope.json',dict(release=version,sitemap=site,urls=paths,extras=extras))
work=list(dict.fromkeys(extras+paths))
rows=[]
with futures.ThreadPoolExecutor(max_workers=2) as pool:
    def task(p):return read(p,keep=True)[0]
    for res in pool.map(task,work):
        rows.append(res)
        if len(rows)%40==0:
            print('Read',len(rows),'of',len(work),'unconfirmed',sum(not x['status'] for x in rows),flush=True)
            dump('urls.json',rows)
dump('urls.json',rows)
revision()
dump('verified.json',dict(release=version,checked=len(rows),sitemap=len(paths),unconfirmed=sum(not x['status'] for x in rows)))
print('Done',len(rows))

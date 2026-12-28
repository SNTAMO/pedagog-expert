'use client';
import {useEffect,useMemo,useState} from 'react';
import {programs,directions,type ProgramType} from '@/lib/catalog';
import {searchPrograms,queryProgramType} from '@/lib/catalog-search';
import ProgramCard from './ProgramCard';
import {CATALOG_PAGE_SIZE as PAGE_SIZE,catalogPagePath} from '@/lib/catalog-paging';
type CatalogProps = {
 children?: React.ReactNode;
 fixedType?: ProgramType;
 fixedDirection?: string;
 initialPage?: number;
 crawlablePagination?: boolean;
 subjectIds?: string[];
 featured?: boolean;
 filterHours?: boolean;
};

const fixedHours = [...new Set(programs.filter(p => p.type === 'pk' && /^\d+$/.test(p.hours)).map(p => p.hours))]
 .sort((a,b) => Number(a) - Number(b));

export default function ProgramCatalog({
 fixedType, fixedDirection, initialPage=1, crawlablePagination=false, children,
 subjectIds, featured=false, filterHours=false
}: CatalogProps) {
 const [type,setType] = useState(fixedType || 'all');
 const [direction,setDirection] = useState(fixedDirection || 'all');
 const [search,setSearch] = useState('');
 const [input,setInput] = useState('');
 const [page,setPage] = useState(initialPage);
 const [filtersOpen,setFiltersOpen] = useState(false);
 const [hours,setHours] = useState('');
 const [full,setFull] = useState(false);
 useEffect(() => {
  function read() {
   const p = new URLSearchParams(location.search);
   const t=p.get('type'), d=p.get('direction'), q=p.get('q') || '', h=p.get('hours') || '';
   const n=Math.max(1,parseInt(p.get('page') || location.pathname.match(/\/stranica\/(\d+)$/)?.[1] || '1',10) || 1);
   setType(fixedType || (t==='pk'||t==='pp' ? t : queryProgramType(q)));
   setDirection(fixedDirection || (directions.some(x=>x.id===d) ? d! : 'all'));
   setHours(filterHours && fixedHours.includes(h) ? h : '');
   setFull(featured && (p.get('list')==='all' || n>1));
   setSearch(q); setInput(q); setPage(n);
  }
  read();
  addEventListener('popstate',read);
  return () => removeEventListener('popstate',read);
 },[fixedType,fixedDirection,initialPage,filterHours,featured]);

 function update(t:string,d:string,q:string,n=1,h=hours,showAll=full) {
  setType(t); setDirection(d); setSearch(q.trim()); setInput(q); setPage(n);
  setHours(h); setFull(showAll);
  const p = new URLSearchParams();
  if(!fixedType && t!=='all') p.set('type',t);
  if(!fixedDirection && d!=='all') p.set('direction',d);
  if(q.trim()) p.set('q',q.trim());
  if(h) p.set('hours',h);
  if(featured && showAll) p.set('list','all');
  if(n>1) p.set('page',String(n));
  history.pushState(null,'',(crawlablePagination?'/programmy':location.pathname)+(p.size?'?'+p:''));
 }
 const selected = useMemo(() => {
  const matches = searchPrograms(search,type,direction);
  return matches.filter(p => (!subjectIds || subjectIds.includes(p.slug)) && (!hours || p.hours === hours));
 },[search,type,direction,subjectIds,hours]);
 const filtered = !!hours || (!fixedDirection && direction!=='all') || (!fixedType && type!=='all');
 const showFeatured = !!children && !search && !full && !filtered;
 const pages=Math.max(1,Math.ceil(selected.length/PAGE_SIZE)),current=Math.min(page,pages),start=(current-1)*PAGE_SIZE;
 const available=directions.filter(d=>programs.some(p=>p.direction===d.id&&(!fixedType||p.type===fixedType)));
 const directPages = crawlablePagination && !filtered && !search;
 const reset=()=>update(fixedType||'all',fixedDirection||'all','',1,'',false);
 const clearQuery=()=>update(type,direction,'');
 function move(n:number){update(type,direction,search,n);document.getElementById('catalog-results')?.scrollIntoView({block:'start'});}
 return <div className="ped-catalog">
 <form className="ped-search-form" role="search" onSubmit={e=>{e.preventDefault();update(type==='all'?queryProgramType(input):type,direction,input);}}><label className="sr-only" htmlFor="catalog-search">Название программы или тема</label><input id="catalog-search" type="search" placeholder="Название программы или тема" value={input} onChange={e=>setInput(e.target.value)}/><button className="ped-button" type="submit">Найти</button></form>
 {(!fixedType||!fixedDirection)&&<><button className="ped-button ped-button-outline ped-filter-toggle" aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={()=>setFiltersOpen(!filtersOpen)}>Фильтры{filtered?' · выбраны':''}</button>
 <div id="catalog-filters" className={'ped-filters '+(filtersOpen?'is-open':'')}>
 {!fixedType&&<div className="ped-tabs" role="group" aria-label="Вид обучения">{[['all','Все программы'],['pk','Повышение квалификации'],['pp','Переподготовка']].map(([value,label])=><button type="button" key={value} aria-pressed={type===value} onClick={()=>update(value,direction,search)}>{label}</button>)}</div>}
 {!fixedDirection&&<label className="ped-direction-filter"><select aria-label="Направление" value={direction} onChange={e=>update(type,e.target.value,search)}><option value="all">Все направления</option>{available.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
 {filterHours && <label className="ped-direction-filter">
   <select aria-label="Объём" value={hours} onChange={e=>update(type,direction,search,1,e.target.value)}>
    <option value="">Любой объём</option>
    {fixedHours.map(h => <option key={h} value={h}>{h} ак. ч.</option>)}
   </select>
 </label>}
 <div className="ped-mobile-filter-actions"><button className="ped-button" onClick={()=>{
   setFiltersOpen(false);
   if (featured && showFeatured) update(type,direction,search,1,hours,true);
   requestAnimationFrame(()=>document.getElementById('catalog-results')?.scrollIntoView({block:'start'}));
 }}>Показать программы</button><button className="ped-button ped-button-outline" onClick={reset}>Сбросить все фильтры</button></div></div></>}
 {featured && !search && <button type="button" className="ped-button ped-button-outline ped-show-catalog"
   onClick={()=>showFeatured ? update(type,direction,'',1,'',true) : reset()}>
   {showFeatured ? 'Все программы ('+selected.length+')' : 'Вернуться к подборкам'}
 </button>}
 {showFeatured ? children : <>
 <div className="ped-result-row" id="catalog-results"><p role="status">{hours && <span>{hours} ак. ч. · </span>}Найдено программ: {selected.length}</p>{selected.length>0&&<p>Показаны {start+1}-{Math.min(start+PAGE_SIZE,selected.length)}</p>}
 {selected.length>0&&search&&<button className="ped-button ped-button-outline" onClick={clearQuery}>Очистить запрос</button>}</div>
 {crawlablePagination && pages > 1 && (
   <details className="ped-page-jump" key={JSON.stringify([current, type, direction, search, hours])}>
     <summary>Страница {current} из {pages}<span>Выбрать страницу</span></summary>
     <nav aria-label="Быстрый переход к странице каталога">
       {Array.from({length:pages}, (_, i) => {
         const n=i+1;
         const label = <><span>Страница {n}</span><small>{i*PAGE_SIZE+1}-{Math.min(n*PAGE_SIZE,selected.length)}</small></>;
         if (n === current) return <span key={n} aria-current="page">{label}</span>;
         if (directPages) return <a key={n} href={catalogPagePath(n)+'#catalog-results'}>{label}</a>;
         return <button type="button" key={n} onClick={()=>{
           move(n);
           requestAnimationFrame(()=>document.querySelector<HTMLElement>('.ped-page-jump summary')?.focus({preventScroll:true}));
         }}>{label}</button>;
       })}
     </nav>
   </details>
 )}
 <h2 className="sr-only">Программы по выбранным условиям</h2>
 <div className="ped-course-grid">{selected.slice(start,start+PAGE_SIZE).map(p=><ProgramCard key={p.slug} program={p}/>)}</div>
 {!selected.length&&<div className="ped-empty"><h2>По этому запросу ничего не найдено</h2><p>Попробуйте более короткое название или выберите другое направление.</p>
 {search ? <button className="ped-button ped-button-outline" onClick={clearQuery}>Очистить запрос</button>
 : !fixedDirection&&direction!=='all'&&<button className="ped-button ped-button-outline" onClick={()=>update(type,'all','')}>Все направления</button>}
 </div>}
 {pages>1&&<nav className="ped-pagination" aria-label="Страницы каталога">{directPages?<>{current>1?<a className="ped-button ped-button-outline" href={catalogPagePath(current-1)}>Предыдущая страница</a>:<span className="ped-page-disabled">Предыдущая страница</span>}<span>Страница {current} из {pages}</span>{current<pages?<a className="ped-button ped-button-outline" href={catalogPagePath(current+1)}>Следующая страница</a>:<span className="ped-page-disabled">Следующая страница</span>}</>:<><button className="ped-button ped-button-outline" disabled={current===1} onClick={()=>move(current-1)}>Предыдущая страница</button><span aria-live="polite">Страница {current} из {pages}</span><button className="ped-button ped-button-outline" disabled={current===pages} onClick={()=>move(current+1)}>Следующая страница</button></>}</nav>}
 </>}
 </div>;
}

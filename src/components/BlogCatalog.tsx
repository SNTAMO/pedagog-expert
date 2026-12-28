'use client';
import {useState} from 'react';
import Link from 'next/link';
import ArticleCover from '@/components/ArticleCover';
import styles from '@/components/ArticleCover.module.css';
import PedIcon from './PedIcon';
export type BlogItem={title:string;description:string;category:string;href:string;cover:string;coverAlt:string;draft?:boolean};
export default function BlogCatalog({items,rubrics}:{items:BlogItem[];rubrics?:{name:string;slug:string}[]}){
 const[query,setQuery]=useState(''),[input,setInput]=useState(''),[category,setCategory]=useState('Все материалы');
 const categories=['Все материалы',...new Set(items.map(p=>p.category))];
 const selected=items.filter(p=>(category==='Все материалы'||category===p.category)&&(p.title+' '+p.description).toLowerCase().includes(query.toLowerCase().trim()));
 return <><form className="ped-search-form" role="search" onSubmit={e=>{e.preventDefault();setQuery(input.trim());if(!input.trim())setCategory('Все материалы');}}><label className="sr-only" htmlFor="blog-search">Найти материал</label><input id="blog-search" type="search" placeholder="Найти материал" value={input} onChange={e=>setInput(e.target.value)}/><button className="ped-button">Найти</button></form>
 {rubrics?.length && !query ? (
   <nav className="ped-tabs ped-blog-tabs ped-category-links" aria-label="Рубрики блога">
     <span aria-current="page">Все материалы</span>
     {rubrics.map(({name,slug})=><Link key={slug} href={'/blog/kategoriya/'+slug}>{name}</Link>)}
   </nav>
 ) : (
 <div className="ped-tabs ped-blog-tabs" role="group" aria-label="Рубрики блога">{categories.map(c=><button key={c} aria-pressed={c===category} onClick={()=>setCategory(c)}>{c}</button>)}</div>
 )}
 {selected.length?<div className={'ped-blog-grid '+styles.grid}>{selected.map((p,i)=><article className="ped-course" key={p.href}><ArticleCover src={p.cover} alt={p.coverAlt} priority={i===0}/><div className="ped-course-body"><p className="ped-course-type"><PedIcon name="article" size={22}/>{p.category}{p.draft&&<span className="ped-draft-chip">Макет</span>}</p><h3>{p.title}</h3><p className="ped-course-description">{p.description}</p><Link href={p.href} className="ped-button ped-button-outline">Читать материал</Link></div></article>)}</div>:<div className="ped-empty"><h2>{items.length?'Материалы не найдены':'Готовим первые материалы'}</h2><p>{items.length?'Попробуйте другой запрос или рубрику.':'Здесь будут статьи о выборе обучения и педагогической практике.'}</p>{items.length>0&&<button className="ped-button ped-button-outline" onClick={()=>{setCategory('Все материалы');setQuery('');setInput('');}}>Сбросить поиск</button>}</div>}
 </>;
}

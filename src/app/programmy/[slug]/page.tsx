import type {Metadata} from 'next';

import Link from 'next/link';

import {notFound} from 'next/navigation';

import {programs,typeLabel,typePath,directionName,directionPath,hourLabel} from '@/lib/programs';

import {abs,site} from '@/lib/site';

import {pageSeo,programSeoTitle} from '@/lib/page-seo';

import {collections} from '@/lib/collections';

import ProgramAction from '@/components/ProgramAction';

import PedIcon from '@/components/PedIcon';

import PedPhoto,{programPhoto} from '@/components/PedPhoto';

export const dynamicParams=false;

export function generateStaticParams(){return programs.map(p=>({slug:p.slug}));}

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{

 const {slug}=await params,p=programs.find(p=>p.slug===slug);if(!p)return {};

 return pageSeo(programSeoTitle(p.title,p.type,p.slug),`«${p.title}». ${typeLabel(p.type)}, ${hourLabel(p.hours)}. ${p.description}`,`/programmy/${slug}`);

}

export default async function ProgramPage({params}:{params:Promise<{slug:string}>}){

 const{slug}=await params,p=programs.find(p=>p.slug===slug);if(!p)notFound();

 const breadcrumbs={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[

 {'@type':'ListItem',position:1,name:'Главная',item:abs('/')},

 {'@type':'ListItem',position:2,name:typeLabel(p.type),item:abs(typePath(p.type))},

 {'@type':'ListItem',position:3,name:directionName(p.direction),item:abs(directionPath(p.type,p.direction))},
 {'@type':'ListItem',position:4,name:p.title,item:abs(`/programmy/${p.slug}`)}]};

 return <div className="ped-program-page">

 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(breadcrumbs).replace(/</g,'\\u003c')}}/>

 <section className="ped-intro ped-program-intro"><div className="ped-container">

 <nav className="ped-crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span>/</span><Link href={typePath(p.type)}>{typeLabel(p.type)}</Link><span>/</span><Link href={directionPath(p.type,p.direction)}>{directionName(p.direction)}</Link></nav>

 <div className="ped-program-hero"><div><p className="ped-course-type"><PedIcon name={p.type==='pk'?'book':'diploma'} size={23}/>{typeLabel(p.type)}</p><h1>{p.title}</h1><p className="ped-lead">{p.description}</p><a className="ped-button ped-hero-application" href="#zayavka">Связаться по программе</a></div><PedPhoto name={programPhoto(p.direction,p.type)} priority/></div>

 <dl className="ped-program-facts"><div><PedIcon name="clock"/><dt>Объём программы</dt><dd>{hourLabel(p.hours)}</dd></div>{p.formatLabel&&<div><PedIcon name="laptop"/><dt>Формат обучения</dt><dd>{p.formatLabel}</dd></div>}<div><PedIcon name="diploma"/><dt>Итоговый документ</dt><dd>{p.document}</dd></div></dl>

 <p className="ped-small">Условия поступления, учебный план и итоговый документ уточняются до зачисления.</p>

 </div></section>

 <div className="ped-container ped-program-content">

 <section id="o-programme"><h2>О программе</h2><p>{p.overview}</p><h3>Кому подойдёт</h3><p>{p.audience}</p></section>

 <section id="soderzhanie"><h2>Что будете изучать</h2><ol className="ped-topic-list">{p.topics.map((topic,i)=><li key={i}><span aria-hidden="true">{String(i+1).padStart(2,'0')}</span><p>{topic}</p></li>)}</ol>

 {p.curriculum?.some(m=>m.items.length>0)&&<div className="ped-curriculum"><h3>Подробнее об учебных разделах</h3>{p.curriculum.filter(m=>m.items.length>0).map((m,i)=><details key={i}><summary><span>{String(i+1).padStart(2,'0')}</span><strong>{m.title}</strong>{m.hours&&<small>{m.hours} ак. ч.</small>}</summary><ul>{m.items.map((x,n)=><li key={n}>{x}</li>)}</ul></details>)}</div>}

 <p className="ped-small">Основные темы программы. Подробный учебный план и распределение часов уточняются до зачисления.</p></section>

 <section id="rezultat"><h2>Что вы разберёте</h2><ul className="ped-checklist">{p.outcomes.map((item,i)=><li key={i}><PedIcon name="check" size={22}/><span>{item}</span></li>)}</ul></section>

 <section id="format"><h2>Как проходит обучение</h2><p>{p.format}</p><dl className="ped-facts"><div><dt>Объём программы</dt><dd>{hourLabel(p.hours)}</dd></div><div><dt>Форма проверки знаний</dt><dd>{p.assessment}</dd></div></dl></section>

 {p.variants&&p.variants.length>1&&<section id="varianty"><h2>Варианты учебного плана</h2><p>Под одним названием доступны разные учебные планы. Сопоставьте их объём и содержание; подходящий вариант уточняется до зачисления.</p><div className="ped-variants">{p.variants.map(v=><article key={v.id}><h3>{v.label}</h3><p>{v.document}</p><ul>{v.topics.map((t,i)=><li key={i}>{t}</li>)}</ul><p>{v.admission}</p></article>)}</div></section>}

 <div className="ped-two-col ped-admission"><section id="postuplenie"><h2>Условия поступления</h2><p>{p.admission}</p><p>При подборе расскажите о своём образовании и задаче обучения. Это поможет проверить условия поступления и перечень документов.</p></section><section id="document"><h2>Документ по итогам</h2><div className="ped-document"><PedIcon name="diploma" size={40}/><h3>{p.document}</h3><p>Предусмотрен после успешного освоения программы и итоговой аттестации.</p></div><p className="ped-small">До поступления проверьте соответствие программы вашей профессиональной задаче. Образец документа и условия его выдачи уточняются при подборе.</p></section></div>

 <section id="voprosy"><h2>Вопросы о программе</h2><div className="ped-faq">{p.faq.map((f,i)=><details key={i}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div></section>

 </div>

 {collections.some(c=>c.programIds.includes(p.slug))&&<section className="ped-section"><div className="ped-container"><h2>Подборки по этой теме</h2><nav className="ped-link-grid" aria-label="Подборки по теме программы">{collections.filter(c=>c.programIds.includes(p.slug)).map(c=><Link href={c.path} key={c.path}>{c.label}</Link>)}</nav></div></section>}

 <section className="ped-section ped-help-section" id="zayavka" tabIndex={-1} aria-labelledby="program-contact-title">
   <div className="ped-container">
     <div className="ped-help">
       <h2 id="program-contact-title">Связаться по программе</h2>
       <p className="ped-help-intro">«{p.title}»</p>
       <div className="ped-contact-methods">
         <a className="ped-button" href={'tel:'+site.org.phone.replace(/[^+\d]/g,'')}>
           <PedIcon name="phone" size={23}/>
           <span><strong>Позвонить</strong><small>{site.org.phone}</small></span>
         </a>
         <a className="ped-button ped-button-outline" href={`mailto:${site.org.email}?subject=${encodeURIComponent('Вопрос о программе «'+p.title+'»')}`}>
           <PedIcon name="mail" size={23}/>
           <span><strong>Написать на почту</strong><small>{site.org.email}</small></span>
         </a>
       </div>
     </div>
   </div>
 </section>

 <ProgramAction title={p.title}/>
 </div>;

}


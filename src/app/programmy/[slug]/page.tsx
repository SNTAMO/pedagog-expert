import {faqLd, ldScript, organizationLd, websiteLd, webPageLd} from '@/lib/seo';
import type {Metadata} from 'next';

import Link from 'next/link';

import {notFound} from 'next/navigation';

import {programs,typeLabel,typePath,directionName,directionPath,hourLabel} from '@/lib/programs';

import {abs} from '@/lib/site';

import {pageSeo,programSeoTitle,programDescription} from '@/lib/page-seo';

import {collections} from '@/lib/collections';

import ProgramContact from '@/components/ProgramContact';
import ProgramHero from '@/components/ProgramHero';

import PedIcon from '@/components/PedIcon';

export const dynamicParams=false;

export function generateStaticParams(){return programs.map(p=>({slug:p.slug}));}

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{

 const {slug}=await params,p=programs.find(p=>p.slug===slug);if(!p)return {};

 const title=programSeoTitle(p.title,p.type,p.slug);
 const description=p.heading ? typeLabel(p.type)+", "+hourLabel(p.hours)+" "+p.description
   : programDescription(p.title,typeLabel(p.type),hourLabel(p.hours),p.description,title);
 return pageSeo(title,description,`/programmy/${slug}`);

}

export default async function ProgramPage({params}:{params:Promise<{slug:string}>}){

 const{slug}=await params,p=programs.find(p=>p.slug===slug);if(!p)notFound();

 const path=`/programmy/${slug}`;
 const comparison=p.compareWith ? programs.find(other=>other.slug===p.compareWith) : undefined;
 const breadcrumbs={'@id':abs(path)+'#breadcrumb','@type':'BreadcrumbList',itemListElement:[

 {'@type':'ListItem',position:1,name:'Главная',item:abs('/')},

 {'@type':'ListItem',position:2,name:typeLabel(p.type),item:abs(typePath(p.type))},

 {'@type':'ListItem',position:3,name:directionName(p.direction),item:abs(directionPath(p.type,p.direction))},
 {'@type':'ListItem',position:4,name:p.title,item:abs(`/programmy/${p.slug}`)}]};

 return <div className="ped-program-page">

 <script type="application/ld+json" dangerouslySetInnerHTML={ldScript([
   organizationLd(),websiteLd(),breadcrumbs,
   {...webPageLd({path,name:p.title,description:p.description}),mainEntity:{'@id':abs(path)+'#course'}},
   {'@type':'Course','@id':abs(path)+'#course',url:abs(path),name:p.title,description:p.description,
     inLanguage:'ru-RU',educationalLevel:typeLabel(p.type),teaches:p.topics,educationalCredentialAwarded:p.document},
   ...(p.faq.length?[faqLd(p.faq.map(({question,answer})=>({q:question,a:answer})),path)]:[])
 ])}/>

 <ProgramHero program={p} />

 <div className="ped-container ped-program-content">

 <section id="o-programme"><h2>О программе</h2><p>{p.overview}</p><h3>Кому подойдёт</h3><p>{p.audience}</p>
 {p.heading && <><h3>Полное название программы</h3><p>{p.title}</p></>}
 </section>

 <section id="soderzhanie"><h2>Что будете изучать</h2><ol className="ped-topic-list">{p.topics.map((topic,i)=><li key={i}><span aria-hidden="true">{String(i+1).padStart(2,'0')}</span><p>{topic}</p></li>)}</ol>

 {p.curriculum?.some(m=>m.items.length>0)&&<div className="ped-curriculum"><h3>Подробнее об учебных разделах</h3>{p.curriculum.filter(m=>m.items.length>0).map((m,i)=><details key={i}><summary><span>{String(i+1).padStart(2,'0')}</span><strong>{m.title}</strong>{m.hours&&<small>{m.hours} ак. ч.</small>}</summary><ul>{m.items.map((x,n)=><li key={n}>{x}</li>)}</ul></details>)}</div>}

 <p className="ped-small">{p.controlHours ? <>В общий объём входит итоговый контроль. На него отводится {p.controlHours} {p.controlHours === 1 ? "академический час" : "академических часа"}.</> : "Основные темы программы. Подробный учебный план и распределение часов уточняются до зачисления."}</p></section>

 <section id="rezultat"><h2>Что вы разберёте</h2><ul className="ped-checklist">{p.outcomes.map((item,i)=><li key={i}><PedIcon name="check" size={22}/><span>{item}</span></li>)}</ul></section>

 <section id="format"><h2>Как проходит обучение</h2><p>{p.format}</p><dl className="ped-facts"><div><dt>Объём программы</dt><dd>{hourLabel(p.hours)}</dd></div><div><dt>Форма проверки знаний</dt><dd>{p.assessment}</dd></div></dl></section>

 {p.variants&&p.variants.length>1&&<section id="varianty"><h2>Варианты учебного плана</h2><p>Под одним названием доступны разные учебные планы. Сопоставьте их объём и содержание; подходящий вариант уточняется до зачисления.</p><div className="ped-variants">{p.variants.map(v=><article key={v.id}><h3>{v.label}</h3><p>{v.document}</p><ul>{v.topics.map((t,i)=><li key={i}>{t}</li>)}</ul><p>{v.admission}</p></article>)}</div></section>}

 <div className="ped-two-col ped-admission"><section id="postuplenie"><h2>Условия поступления</h2><p>{p.admission}</p><p>При подборе расскажите о своём образовании и задаче обучения. Это поможет проверить условия поступления и перечень документов.</p></section><section id="document"><h2>Документ по итогам</h2><div className="ped-document"><PedIcon name="certificate" size={40}/><h3>{p.document}</h3><p>Предусмотрен после успешного освоения программы и итоговой аттестации.</p></div><p className="ped-small">До поступления проверьте соответствие программы вашей профессиональной задаче. Образец документа и условия его выдачи уточняются при подборе.</p></section></div>

 <section id="voprosy"><h2>Вопросы о программе</h2><div className="ped-faq">{p.faq.map((f,i)=><details key={i}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div>
 {comparison && <><h3>Для сравнения</h3><Link className="ped-text-link" href={"/programmy/"+comparison.slug}>{comparison.heading ?? comparison.title} · {typeLabel(comparison.type).toLowerCase()}, {hourLabel(comparison.hours)}</Link></>}
 </section>

 </div>

 {collections.some(c=>c.programIds.includes(p.slug))&&<section className="ped-section"><div className="ped-container"><h2>Подборки по этой теме</h2><nav className="ped-link-grid" aria-label="Подборки по теме программы">{collections.filter(c=>c.programIds.includes(p.slug)).map(c=><Link href={c.path} key={c.path}>{c.label}</Link>)}</nav></div></section>}

 <section className="ped-section ped-help-section" id="zayavka" tabIndex={-1} aria-labelledby="program-contact-title">
   <div className="ped-container">
     <ProgramContact title="Связаться по программе" programTitle={p.title} headingId="program-contact-title"
       request={{kind:'program', topic:p.title, details:(p.type === 'pp' ? 'Переподготовка' : typeLabel(p.type))+' ·\u00a0'+hourLabel(p.hours).replaceAll(' ', '\u00a0')}} />
   </div>
 </section>

 </div>;

}


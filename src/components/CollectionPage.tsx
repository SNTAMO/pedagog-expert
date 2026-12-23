import Link from 'next/link';
import {abs} from '@/lib/site';
import {collectionPrograms,type Collection} from '@/lib/collections';
import {typeLabel} from '@/lib/catalog';
import ProgramContact from './ProgramContact';
import { InquiryTrigger } from './InquiryPreview';
import ProgramCard from './ProgramCard';
import CoursePhoto from './CoursePhoto';
import GuidedCollection from './GuidedCollection';
export default function CollectionPage({collection:c}:{collection:Collection}){
 const programs=collectionPrograms(c);
 if(c.guide) return <GuidedCollection collection={c} guide={c.guide} programs={programs}/>;
 const ld={'@context':'https://schema.org','@graph':[
 {'@type':'CollectionPage','@id':abs(c.path),name:c.title,description:c.description,url:abs(c.path)},
 {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Главная',item:abs('/')},{'@type':'ListItem',position:2,name:'Программы',item:abs('/programmy')},{'@type':'ListItem',position:3,name:c.title,item:abs(c.path)}]},
 {'@type':'ItemList',numberOfItems:programs.length,itemListElement:programs.map((p,i)=>({'@type':'ListItem',position:i+1,name:p.title,url:abs('/programmy/'+p.slug)}))}
 ]};
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,'\\u003c')}}/>
 <section className="ped-intro"><div className="ped-container"><nav className="ped-crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span>/</span><Link href={c.parent}>{c.type?typeLabel(c.type):'Каталог программ'}</Link></nav><div className="ped-program-hero"><div><h1>{c.title}</h1><p className="ped-lead">{c.intro}</p><p className="ped-small">{programs.length} программ в подборке. {c.selection}</p><InquiryTrigger label="Получить консультацию" /></div><CoursePhoto path={c.path} priority/></div></div></section>
 <section className="ped-section"><div className="ped-container"><h2>Программы обучения</h2><div className="ped-course-grid ped-collection-programs">{programs.map(p=><ProgramCard key={p.slug} program={p}/>)}</div></div></section>
 <section className="ped-section"><div className="ped-container ped-reading">{c.sections.map(s=><section key={s.title}><h2>{s.title}</h2><p>{s.text}</p></section>)}<h2>Вопросы о выборе программы</h2><div className="ped-faq">{c.faq.map(f=><details key={f.question}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div><Link href={c.parent} className="ped-text-link">Посмотреть другие программы направления</Link></div></section>
 <section className="ped-section ped-help-section" id="zayavka"><div className="ped-container"><ProgramContact request={{kind:'direction',topic:c.title}} intro="Обсудим вашу задачу, содержание программы и условия поступления."/></div></section></>;
}

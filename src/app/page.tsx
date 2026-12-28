import PageGraph from '@/components/PageGraph';
import type {Metadata} from 'next';
import Link from 'next/link';
import PedPhoto from '@/components/PedPhoto';
import PedIcon,{directionIcons} from '@/components/PedIcon';
import ProgramContact from '@/components/ProgramContact';
import { InquiryTrigger } from '@/components/InquiryPreview';
import {programs,directions,typePath} from '@/lib/catalog';
import {pageSeo} from '@/lib/page-seo';
export const metadata:Metadata=pageSeo('Повышение квалификации и переподготовка педагогов | Педагог Эксперт','Программы дополнительного профессионального образования для педагогов. Сравните направления и учебные планы. Если нужна помощь с выбором, позвоните или напишите.','/');
export default function Home(){return <>
 <PageGraph path="/" name="Педагог Эксперт" description={String(metadata.description)}/>
 <section className="ped-hero">
   <div className="ped-container ped-hero-grid">
     <div>
       <h1>Повышение квалификации и переподготовка <span>для педагогов</span></h1>
       <nav className="ped-hero-options" aria-label="Вид обучения">
         <Link href={typePath('pk')}>
           <PedIcon name="book" size={26}/>
           <span><strong>Повышение квалификации</strong><small>Обновить знания по специальности</small></span>
         </Link>
         <Link href={typePath('pp')}>
           <PedIcon name="diploma" size={26}/>
           <span><strong>Переподготовка</strong><small>Освоить новое направление</small></span>
         </Link>
       </nav>
       <InquiryTrigger label="Подобрать программу" variant="hero" />
       <div id="home-cookie-slot" />
     </div>
     <PedPhoto name="hero-geometry" priority alt="Учительница объясняет геометрию у меловой доски" sizes="(max-width: 700px) calc(121vw - 48px), (max-width: 1230px) 60vw, 710px" />
   </div>
 </section>
 <section className="ped-section"><div className="ped-container"><h2>Найдите свою программу</h2><p className="ped-section-intro">{programs.length} программ · {directions.length} направлений</p><form action="/programmy" className="ped-search-form" role="search"><label className="sr-only" htmlFor="home-search">Название программы или тема</label><input name="q" id="home-search" type="search" placeholder="Название программы или тема"/><button className="ped-button">Найти</button></form><div className="ped-directions">{directions.slice(0,6).map(d=><Link href={`/programmy?direction=${d.id}`} key={d.id}><PedIcon name={directionIcons[d.id]} size={34}/><span>{d.name}</span></Link>)}</div><Link className="ped-text-link ped-all-directions" href="/programmy">Все направления</Link></div></section>
 <section className="ped-section"><div className="ped-container ped-entry-grid"><div><h2>Как поступить</h2><ol className="ped-steps">{[['Выберите программу','Посмотрите темы, объём и предусмотренный итоговый документ.'],['Уточните условия','Сопоставим программу с вашим образованием и задачей.'],['Примите решение','До оформления получите условия поступления и сведения об обучении.']].map(([title,text],i)=><li key={title}><span>{i+1}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol><Link className="ped-text-link" href="/kak-prohodit-obuchenie">Подробнее о поступлении</Link></div><PedPhoto name="editorial/admission" alt="Консультант объясняет педагогу порядок поступления"/></div></section>
 <section className="ped-section ped-help-section" id="zayavka"><div className="ped-container"><ProgramContact request={{kind:'home'}}/></div></section>
 </>}

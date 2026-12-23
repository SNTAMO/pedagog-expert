import Link from 'next/link';
import PedPhoto from './PedPhoto';
import ProgramContact from './ProgramContact';
import type {ReactNode} from 'react';
export default function ArticleLayout({title,description,meta,cover,children,toc,showHelp=true}:{title:string;description:string;meta:ReactNode;cover?:ReactNode;children:ReactNode;toc:{id:string;label:string}[];showHelp?:boolean}){
 return <><section className="ped-intro"><div className="ped-container"><nav className="ped-crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span>/</span><Link href="/blog">Блог</Link></nav><div className="ped-article-heading"><h1>{title}</h1><div className="ped-article-meta">{meta}</div><p className="ped-lead">{description}</p></div>{cover??<PedPhoto name="editorial/journal" alt="Учительница читает книгу в школьной библиотеке" priority sizes="(max-width: 1230px) calc(100vw - 40px), 1180px"/>}</div></section>
 <div className="ped-container ped-reading-grid"><article className="ped-article">{children}</article>{toc.length>0&&<aside className="ped-toc" aria-label="Содержание статьи"><h2>В статье</h2>{toc.map(item=><a href={'#'+item.id} key={item.id}>{item.label}</a>)}</aside>}</div>
 {showHelp&&<section className="ped-section ped-help-section" id="zayavka"><div className="ped-container"><ProgramContact request={{kind:'article',topic:title}} title="Поможем подобрать программу" intro="Обсудим вашу задачу и подходящее обучение."/></div></section>}</>;
}

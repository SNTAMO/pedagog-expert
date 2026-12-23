import {getDraftPosts} from '@/lib/posts';
import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import BlogCatalog from '@/components/BlogCatalog';
import ProgramTypes from '@/components/ProgramTypes';
import ProgramContact from '@/components/ProgramContact';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Макет блога | Локальный просмотр',robots:{index:false,follow:false}};
export default function PreviewBlog(){if(process.env.NODE_ENV!=='development')notFound();return <><section className="ped-intro"><div className="ped-container"><p className="ped-preview-note">Локальный просмотр. Черновики статей до публикации.</p><h1>Материалы для педагогов</h1><p className="ped-lead">Разбираем выбор обучения, содержание программ и вопросы профессионального развития.</p></div></section><section className="ped-section ped-catalog-section"><div className="ped-container"><BlogCatalog items={getDraftPosts().map(p=>({title:p.h1,description:p.description,category:p.category,cover:p.cover,coverAlt:p.coverAlt,href:'/preview/blog/'+p.slug,draft:true}))}/><h2>Программы для педагогов</h2><ProgramTypes/></div></section><section className="ped-section ped-help-section"><div className="ped-container"><ProgramContact/></div></section></>}

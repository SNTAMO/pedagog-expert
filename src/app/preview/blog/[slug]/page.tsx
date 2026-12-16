import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getDraftPost} from '@/lib/posts';
import {getAuthor,authorHref} from '@/lib/authors';
import {tocItems} from '@/lib/content';
import ArticleLayout from '@/components/ArticleLayout';
import PedPhoto from '@/components/PedPhoto';
import MdxBody from '@/components/MdxBody';
import {Faq,Sources} from '@/components/ui';

export const dynamic='force-dynamic';
type Props={params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const p=getDraftPost((await params).slug);
 if(!p)return {robots:{index:false,follow:false}};
 return {title:p.title,description:p.description,robots:{index:false,follow:false},openGraph:{type:'website',title:p.ogTitle||p.title,description:p.description,images:[{url:p.cover,width:1440,height:960,alt:p.coverAlt}]}};
}
export default async function DraftArticle({params}:Props){
 if(process.env.NODE_ENV!=='development')notFound();
 const p=getDraftPost((await params).slug);if(!p)notFound();
 const author=getAuthor(p.author),faq=p.faq.length?<Faq items={p.faq}/>:null;
 return <ArticleLayout title={p.h1} description={p.description} showHelp={false} toc={tocItems(p.headings)}
  cover={<PedPhoto name="hero-study" alt={p.coverAlt} priority sizes="(max-width: 1230px) calc(100vw - 40px), 1180px"/>}
  meta={<><p><span className="ped-draft-chip">{p.contentApproved?'Текст согласован':'Черновик'}</span> · {p.category} · {p.readMin} мин. чтения</p><p><Link href={authorHref(author)}>{author.name}</Link> · {author.role}</p><p>{p.draftCreated&&<>Подготовлен <time dateTime={p.draftCreated}>{new Date(p.draftCreated).toLocaleDateString('ru-RU',{timeZone:'UTC'})}</time>. </>}{p.contentApproved?<>Согласован <time dateTime={p.contentApproved}>{new Date(p.contentApproved).toLocaleDateString('ru-RU',{timeZone:'UTC'})}</time>. Локальный просмотр.</>:'Проверка текста ожидается.'}</p></>}>
  <MdxBody source={p.content} slots={{faq,sources:<Sources items={p.sources}/>}}/>{p.faqSlot?null:faq}
 </ArticleLayout>;
}

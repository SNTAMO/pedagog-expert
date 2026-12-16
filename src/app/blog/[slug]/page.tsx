import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getAllPosts,getPost} from '@/lib/posts';
import {getAuthor,authorHref} from '@/lib/authors';
import {tocItems} from '@/lib/content';
import {pageTitle} from '@/lib/site';
import {articleLd,organizationLd,websiteLd,personLd,breadcrumbLd,faqLd,ldScript,ogImage} from '@/lib/seo';
import ArticleLayout from '@/components/ArticleLayout';
import MdxBody from '@/components/MdxBody';
import ApplicationDraft from '@/components/ApplicationDraft';
import {Faq,Sources} from '@/components/ui';
export const revalidate=3600;
export const dynamicParams=true;
export function generateStaticParams(){return getAllPosts().map(p=>({slug:p.slug}));}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const{slug}=await params,p=getPost(slug);if(!p)return {};
 return {title:pageTitle(p.title),description:p.description,alternates:{canonical:`/blog/${p.slug}`},openGraph:{type:'article',title:p.title,description:p.description,url:`/blog/${p.slug}`,publishedTime:p.date||undefined,modifiedTime:p.updated||p.date||undefined,images:[ogImage(p.cover)]}};
}
export default async function PostPage({params}:{params:Promise<{slug:string}>}){
 const{slug}=await params,p=getPost(slug);if(!p)notFound();
 const author=getAuthor(p.author),path=`/blog/${p.slug}`,faq=p.faq.length?<Faq items={p.faq}/>:null;
 const nodes:object[]=[organizationLd(),websiteLd(),personLd(p.author),articleLd(p),breadcrumbLd([{name:'Главная',href:'/'},{name:'Блог',href:'/blog'},{name:p.title,href:path}],path)];
 if(p.faq.length)nodes.push(faqLd(p.faq,path));
 return <><script type="application/ld+json" dangerouslySetInnerHTML={ldScript(nodes)}/><ArticleLayout title={p.h1} description={p.description} toc={tocItems(p.headings)} meta={<p>{p.category} · <Link href={authorHref(author)}>{author.name}</Link>{p.date&&<> · <time dateTime={p.date}>{new Date(p.date).toLocaleDateString('ru-RU',{timeZone:'UTC'})}</time></>}{p.updated&&p.updated!==p.date&&<> · Обновлено <time dateTime={p.updated}>{new Date(p.updated).toLocaleDateString('ru-RU',{timeZone:'UTC'})}</time></>} · {p.readMin} мин. чтения</p>} cover={p.cover?(
 /* eslint-disable-next-line @next/next/no-img-element */
 <img src={p.cover} alt={p.coverAlt||''} width={1280} height={720} className="ped-photo" fetchPriority="high"/>
 ):undefined}><MdxBody source={p.content} slots={{cta:<ApplicationDraft/>,faq,sources:<Sources items={p.sources}/>}}/>{p.faqSlot?null:faq}</ArticleLayout></>;
}

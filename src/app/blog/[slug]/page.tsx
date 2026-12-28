import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getAllPosts,getPost,getRelated} from '@/lib/posts';
import {getAuthor,authorHref} from '@/lib/authors';
import {tocItems} from '@/lib/content';
import {pageTitle} from '@/lib/site';
import {articleLd,organizationLd,websiteLd,personLd,breadcrumbLd,faqLd,ldScript,ogImage} from '@/lib/seo';
import ArticleLayout from '@/components/ArticleLayout';
import ArticleCover from '@/components/ArticleCover';
import MdxBody from '@/components/MdxBody';


// Preserve editorial slots. Older articles have no marker. Only split at a top-level section.
function articleBody(body:string) {
 if (/^\s*<!--\s*inline-cta\s*-->/m.test(body)) return body;
 let fence='', sections=0;
 const lines=body.split('\n');
 for(let i=0;i<lines.length;i++){
   const boundary=lines[i].match(/^\s*(```|~~~)/)?.[1];
   if(boundary){fence=fence===boundary?'':fence||boundary;continue;}
   if(fence||!/^##\s/.test(lines[i])) continue;
   if(++sections===4 || (sections>1 && /^## (Частые вопросы|Источники)/.test(lines[i]))){
     lines.splice(i,0,'','<!-- inline-cta -->','');break;
   }
 }
 return lines.join('\n');
}
import {Faq,Sources} from '@/components/ui';
export const revalidate=3600;
export const dynamicParams=true;
export function generateStaticParams(){return getAllPosts().map(p=>({slug:p.slug}));}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const{slug}=await params,p=getPost(slug);if(!p)return {};
 return {title:pageTitle(p.title),description:p.description,alternates:{canonical:`/blog/${p.slug}`},openGraph:{type:'article',title:p.title,description:p.description,url:`/blog/${p.slug}`,publishedTime:p.date||undefined,modifiedTime:p.updated||p.date||undefined,images:[{url:ogImage(p.cover),width:1440,height:960,alt:p.coverAlt}]}};
}
export default async function PostPage({params}:{params:Promise<{slug:string}>}){
 const{slug}=await params,p=getPost(slug);if(!p)notFound();
 const author=getAuthor(p.author),path=`/blog/${p.slug}`,faq=p.faq.length?<Faq items={p.faq}/>:null;
 const nodes:object[]=[organizationLd(),websiteLd(),personLd(p.author),articleLd(p),breadcrumbLd([{name:'Главная',href:'/'},{name:'Блог',href:'/blog'},{name:p.title,href:path}],path)];
 const related=getRelated(p,3);
 const companion = related.find(item=>[
   'psikhologo-pedagogicheskiy-konsilium-v-shkole',
   'sistemno-deyatelnostnyy-podkhod-v-obuchenii',
 ].includes(item.slug));
 if(p.faq.length)nodes.push(faqLd(p.faq,path));
 return <><script type="application/ld+json" dangerouslySetInnerHTML={ldScript(nodes)}/><ArticleLayout title={p.h1} description={p.description} toc={tocItems(p.headings)} meta={<p><Link href={`/blog/kategoriya/${p.categorySlug}`}>{p.category}</Link> · <Link href={authorHref(author)}>{author.name}</Link>{p.date&&<> · <time dateTime={p.date}>{new Date(p.date).toLocaleDateString('ru-RU',{timeZone:'UTC'})}</time></>}{p.updated&&p.updated!==p.date&&<> · Обновлено <time dateTime={p.updated}>{new Date(p.updated).toLocaleDateString('ru-RU',{timeZone:'UTC'})}</time></>} · {p.readMin} мин. чтения</p>} cover={<ArticleCover src={p.cover} alt={p.coverAlt} priority lead/>}><MdxBody source={articleBody(p.content)} slots={{cta:<>
 {companion && <p>{companion.slug.startsWith('psikhologo-')
    ? 'Если трудности на уроках повторяются, узнайте, '
    : 'Пример того, как учитель замечает трудности и меняет задание, есть в разборе '}
   <Link href={`/blog/${companion.slug}`}>{companion.slug.startsWith('psikhologo-')
    ? 'как школьный консилиум помогает подобрать поддержку ребёнку'
    : 'урока математики с системно-деятельностным подходом'}</Link>.</p>}
 <aside className="article-cta ped-inline-consult" data-cta="selection"><strong>Нужно подобрать программу обучения?</strong><p>Расскажите, с каким классом вы работаете и какие задачи хотите решить.</p><a className="ped-button" href="#zayavka">Связаться по программе</a></aside></>,faq,sources:<Sources items={p.sources}/>}}/>{p.faqSlot?null:faq}</ArticleLayout>
 {related.length>0 && <section aria-labelledby="related-title" className="ped-section related-articles">
   <div className="ped-container"><div className="ped-related-inner"><h2 id="related-title">Читайте также</h2>
     <div className="ped-related-cards">
       {related.map(post=><Link key={post.slug} className="ped-course related-card" href={`/blog/${post.slug}`}>
         <ArticleCover src={post.cover} alt={post.coverAlt}/>
         <div className="ped-course-body"><h3>{post.title}</h3></div>
       </Link>)}
     </div>
   </div></div>
 </section>}</>;
}

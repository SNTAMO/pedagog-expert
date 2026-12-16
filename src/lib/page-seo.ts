import type {Metadata} from 'next';
import {abs} from './site';
import curatedTitles from '@/data/program-seo-titles.json';
export function pageSeo(title:string,description:string,path:string):Metadata{
 return {title,description,alternates:{canonical:path},openGraph:{type:'website',locale:'ru_RU',siteName:'Педагог Эксперт',title,description,url:abs(path),images:[{url:abs('/images/hero-study-1440.webp'),width:1440,height:960,alt:'Фотоиллюстрация: педагог учится за ноутбуком'}]}};
}
// Curated SEO labels are independent of full program names and never truncate them.
export function programSeoTitle(title:string,type:'pk'|'pp',slug?:string):string{
 const curated=curatedTitles as Record<string,string>;
 if(slug&&curated[slug])return curated[slug];
 const intent=type==='pk'?'повышение квалификации':'профессиональная переподготовка';
 const full=`${title}: ${intent}`,branded=`${full} | Педагог Эксперт`;
 if(branded.length<=70)return branded;
 if(full.length<=70)return full;
 return `${title} | ${type==='pk'?'Повышение квалификации':'ПП'}`;
}

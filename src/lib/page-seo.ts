import type {Metadata} from 'next';
import {abs} from './site';
import coursePhotos from '@/components/course-photos.json';
import curatedTitles from '@/data/program-seo-titles.json';
export function pageSeo(title:string,description:string,path:string):Metadata{
 const entry=(coursePhotos as Record<string,(string|number)[]>)[path];
 const image=entry ? {url:abs('/images/education/'+entry[0]+'.webp'),width:Number(entry[1]),height:Number(entry[1])*2/3,alt:title}
   : path==='/blog' ? {url:abs('/images/editorial/journal-1440.webp'),width:1440,height:960,alt:'Учительница читает книгу в школьной библиотеке'}
   : {url:abs('/images/hero-geometry-1440.webp'),width:1440,height:960,alt:'Учительница объясняет геометрию у меловой доски'};
 return {title,description,alternates:{canonical:path},openGraph:{type:'website',locale:'ru_RU',siteName:'Педагог Эксперт',title,description,url:abs(path),images:[image]}};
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

// Keep complete phrases and the study load, even for multi-line official titles.
export function programDescription(subject:string,kind:string,hours:string,detail:string,seoTitle:string) {
 const label = seoTitle.split(' | ')[0];
 const duration = hours.replace(/\.$/,'');
 const full = `«${subject}». ${kind}, ${duration}.`;
 const base = full.length<=127 ? full : `${label}. ${kind}, ${duration}.`;
 const candidates = [detail,'Темы курса, условия поступления и итоговый документ.','Программа курса и условия поступления.','Содержание курса.'];
 return [base, candidates.find(s=>s && base.length+s.length<160)].filter(Boolean).join(' ');
}

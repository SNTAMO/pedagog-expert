import {CatalogGraph} from '@/components/PageGraph';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import {programs} from '@/lib/catalog';
import {CATALOG_PAGE_SIZE,catalogPagePath} from '@/lib/catalog-paging';
import {pageSeo} from '@/lib/page-seo';
import ProgramCatalog from '@/components/ProgramCatalog';
import ProgramContact from '@/components/ProgramContact';
import { InquiryTrigger } from '@/components/InquiryPreview';
export const dynamicParams=false;
const total=Math.ceil(programs.length/CATALOG_PAGE_SIZE);
export function generateStaticParams(){return Array.from({length:total-1},(_,i)=>({page:String(i+2)}));}
function valid(value:string){const n=Number(value);return Number.isInteger(n)&&String(n)===value&&n>=2&&n<=total?n:null;}
export async function generateMetadata({params}:{params:Promise<{page:string}>}){
 const{page}=await params,n=valid(page);if(!n)return {};
 return pageSeo(`Программы для педагогов: страница ${n} | Педагог Эксперт`,`Каталог программ ДПО для педагогов, страница ${n}: программы ${(n-1)*CATALOG_PAGE_SIZE+1}-${Math.min(n*CATALOG_PAGE_SIZE,programs.length)}. Содержание обучения, объём и условия поступления.`,catalogPagePath(n));
}
export default async function CatalogPage({params}:{params:Promise<{page:string}>}){
 const{page}=await params,n=valid(page);if(!n)notFound();
 return <><CatalogGraph page={n}/><section className="ped-intro"><div className="ped-container"><nav className="ped-crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span>/</span><Link href="/programmy">Каталог программ</Link></nav><h1>Программы для педагогов, страница {n}</h1><p className="ped-lead">Страница {n} из {total}. Сравните содержание, объём и условия поступления.</p><InquiryTrigger label="Помогите выбрать программу" /></div></section><section className="ped-section ped-catalog-section"><div className="ped-container"><ProgramCatalog initialPage={n} crawlablePagination/></div></section><section className="ped-section ped-help-section" id="zayavka"><div className="ped-container"><ProgramContact request={{kind:'catalog'}}/></div></section></>;
}

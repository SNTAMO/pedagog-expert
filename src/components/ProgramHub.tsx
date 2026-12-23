import Link from 'next/link';
import ProgramCatalog from './ProgramCatalog';
import CoursePhoto from './CoursePhoto';
import CatalogNavigation from './CatalogNavigation';
import JsonLd from './SeoBreadcrumbs';
import ProgramContact from './ProgramContact';
import { InquiryTrigger } from './InquiryPreview';
import {directionName,typeLabel,typePath,type ProgramType} from '@/lib/catalog';
export default function ProgramHub({type,direction}:{type:ProgramType;direction?:string}){
 const path=typePath(type)+(direction?'/'+direction:'');
 const title=direction?`${typeLabel(type)}: ${directionName(direction).toLowerCase()}`:type==='pk'?'Повышение квалификации для педагогов':'Профессиональная переподготовка для педагогов';
 return <><JsonLd items={[{name:'Главная',path:'/'},{name:'Каталог',path:'/programmy'},{name:title,path}]}/><section className="ped-intro"><div className="ped-container"><nav className="ped-crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span>/</span><Link href="/programmy">Каталог</Link>{direction&&<><span>/</span><Link href={typePath(type)}>{typeLabel(type)}</Link></>}</nav><div className="ped-program-hero"><div><h1>{title}</h1><p className="ped-lead">{type==='pk'?'Выберите тему, которую хотите глубже изучить для своей работы. Сравните содержание, объём и условия программ.':'Сравните программы по направлению, учебным темам и объёму подготовки. Перед поступлением важно проверить соответствие программы вашему образованию и профессиональной задаче.'}</p><InquiryTrigger label="Получить консультацию" /></div><CoursePhoto path={path} priority/></div></div></section><section className="ped-section ped-catalog-section" id="programmy"><div className="ped-container"><CatalogNavigation type={type} direction={direction}/><ProgramCatalog fixedType={type} fixedDirection={direction}/></div></section><section className="ped-section ped-help-section" id="zayavka"><div className="ped-container"><ProgramContact request={{kind:'direction',topic:title}}/></div></section></>;
}

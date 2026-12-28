import Link from 'next/link';
import {CatalogGraph} from '@/components/PageGraph';
import type {Metadata} from 'next';
import ProgramCatalog from '@/components/ProgramCatalog';
import CatalogNavigation from '@/components/CatalogNavigation';
import ProgramContact from '@/components/ProgramContact';
import { InquiryTrigger } from '@/components/InquiryPreview';
import {programs} from '@/lib/catalog';
import {pageSeo} from '@/lib/page-seo';
export const metadata:Metadata=pageSeo('Каталог программ ДПО для педагогов | Педагог Эксперт','Повышение квалификации и профессиональная переподготовка для педагогов. Поиск по программе и направлению, учебные темы, объём и условия поступления.','/programmy');
export default function Programs(){return <><CatalogGraph/><section className="ped-intro"><div className="ped-container"><nav className="ped-crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span>/</span><span>Каталог программ</span></nav><h1>Программы обучения для педагогов</h1><p className="ped-lead">Выберите тип обучения и направление. В карточке программы собраны учебные темы, объём и условия поступления.</p><p className="ped-small">{programs.length} программ в каталоге</p><InquiryTrigger label="Помогите выбрать программу" /></div></section><section className="ped-section ped-catalog-section"><div className="ped-container"><CatalogNavigation/><ProgramCatalog crawlablePagination/></div></section><section className="ped-section ped-help-section" id="zayavka"><div className="ped-container"><ProgramContact request={{kind:'catalog'}}/></div></section></>}

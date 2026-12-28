import {pageSeo} from '@/lib/page-seo';
import Link from 'next/link';
export const metadata={...pageSeo('Консультация по обучению | Педагог Эксперт','Как связаться с академией и уточнить условия поступления.','/spasibo'),robots:{index:false,follow:false},};
export default function ThanksPage(){return <section className="ped-section"><div className="ped-container ped-reading"><h1>Консультация по обучению</h1><p className="ped-lead">Поможем подобрать программу и уточнить условия поступления.</p><p><Link className="ped-text-link" href="/kontakty">Связаться с академией</Link></p><Link className="ped-button" href="/programmy">Вернуться к программам</Link></div></section>;}

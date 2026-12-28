import Link from 'next/link';
import PageGraph from '@/components/PageGraph';
import {pageSeo} from '@/lib/page-seo';
import {site} from '@/lib/site';
export const metadata={...pageSeo('Контакты | Педагог Эксперт','Телефон и электронная почта проекта Педагог Эксперт. Реквизиты оператора заявок: АНО ДПО «СНТА».','/kontakty'),};
export default function Contacts(){return <section className="ped-section"><div className="ped-container ped-reading ped-legal-text">
 <PageGraph path="/kontakty" name="Контакты" description={metadata.description!}/>
 <nav className="ped-crumbs" aria-label="Хлебные крошки"><Link href="/">Главная</Link><span>/</span><span>Контакты</span></nav>
 <p className="ped-eyebrow">КОНТАКТЫ</p><h1>Будем на связи</h1><p className="ped-lead">Поможем с выбором направления и программы обучения.</p>
 <dl className="ped-contact-details"><div><dt>Телефон</dt><dd><a href={'tel:'+site.org.phone.replace(/[^+\d]/g,'')}>{site.org.phone}</a></dd></div><div><dt>Электронная почта</dt><dd><a href={'mailto:'+site.org.email}>{site.org.email}</a></dd></div></dl>
 <h2>Оператор заявок</h2><p>{site.org.legalName}</p><dl className="ped-contact-details"><div><dt>ИНН</dt><dd>{site.org.inn}</dd></div><div><dt>ОГРН</dt><dd>{site.org.ogrn}</dd></div><div><dt>Место нахождения</dt><dd>{site.org.address}</dd></div></dl>
 </div></section>}

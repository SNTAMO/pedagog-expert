import type {ReactNode} from 'react';
import Breadcrumbs from '@/components/Breadcrumbs';
import {site} from '@/lib/site';
export default function LegalShell({title,path,version,children}:{title:string;path:string;version:string;children:ReactNode}){
 const org=site.org,rows=[['Оператор',org.legalName],['ИНН',org.inn],['ОГРН',org.ogrn],['Место нахождения',org.address],['Телефон',org.phone],['Электронная почта',org.email],['Сайт',site.domain]];
 return <section className="ped-section"><div className="ped-container ped-reading ped-legal-text"><Breadcrumbs items={[{name:'Главная',href:'/'},{name:title,href:path}]}/><h1>{title}</h1><p className="ped-small">Проект редакции от {version}</p>
 <div className="ped-note"><strong>Проект документа для согласования.</strong> Форма пока демонстрационная. Перед запуском нужно определить доставку и хранение заявок, сроки удаления и проверить документ с ответственным за персональные данные.</div>
 <div>{children}</div><h2>Реквизиты оператора</h2><dl className="ped-contact-details">{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'Требует уточнения'}</dd></div>)}</dl></div></section>;
}

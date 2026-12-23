import Link from 'next/link';
import PedIcon from './PedIcon';
export default function ProgramTypes(){return <div className="ped-type-grid">{([
 {href:'/povyshenie-kvalifikacii',icon:'book',title:'Повышение квалификации',text:'Изучите отдельную тему или обновите знания в своей области. Сравните содержание и объём программ.'},
 {href:'/perepodgotovka',icon:'diploma',title:'Профессиональная переподготовка',text:'Подберите программу для нового направления профессиональной деятельности.'}
 ] as const).map(p=><article className="ped-type-card" key={p.href}><PedIcon name={p.icon} size={44}/><div><h2>{p.title}</h2><p>{p.text}</p><Link className="ped-text-link" href={p.href}>Смотреть программы</Link></div></article>)}</div>}

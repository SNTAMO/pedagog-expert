'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useRef,useState} from 'react';
import PedIcon from './PedIcon';
const links=[['/povyshenie-kvalifikacii','Повышение квалификации'],['/perepodgotovka','Переподготовка'],['/programmy','Каталог'],['/blog','Блог']];
export default function SiteHeader({phone}: {phone: string}){
 const pathname=usePathname(),[open,setOpen]=useState(false),toggle=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!open)return;const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);toggle.current?.focus();}};document.addEventListener('keydown',escape);return()=>document.removeEventListener('keydown',escape);},[open]);
 return <header className="ped-header"><div className="ped-container ped-header-row"><Link href="/" className="ped-brand" onClick={()=>setOpen(false)}>Педагог Эксперт</Link>
 <button className="ped-menu-toggle ped-button" ref={toggle} aria-expanded={open} aria-controls="main-navigation" onClick={()=>setOpen(!open)}><PedIcon name={open?'close':'menu'} size={19}/>{open?'Закрыть':'Меню'}</button>
 <nav id="main-navigation" className={open?'is-open':''} aria-label="Основная навигация">{links.map(([href,label])=><Link key={href} href={href} aria-current={pathname.startsWith(href)?'page':undefined} onClick={()=>setOpen(false)}>{label}</Link>)}</nav>
 <a className="ped-header-phone" href={'tel:' + phone.replace(/[^+\d]/g, '')}
    aria-label={'Позвонить по номеру ' + phone} onClick={()=>setOpen(false)}>
   <PedIcon name="phone" size={19}/>{phone}
 </a>
 </div></header>;
}

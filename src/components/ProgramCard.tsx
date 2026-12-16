import Link from 'next/link';
import {typeLabel,hourLabel,type ProgramSummary} from '@/lib/catalog';
import PedIcon from './PedIcon';
import PedPhoto,{programPhoto} from './PedPhoto';
export default function ProgramCard({program:p}:{program:ProgramSummary}){
 return <article className="ped-course"><PedPhoto name={programPhoto(p.direction,p.type)}/><div className="ped-course-body"><p className="ped-course-type"><PedIcon name={p.type==='pk'?'book':'diploma'} size={22}/>{typeLabel(p.type)}</p><h3>{p.title}</h3><p className="ped-course-description">{p.description}</p><div className="ped-course-facts"><span><PedIcon name="clock" size={19}/>{hourLabel(p.hours)}</span>{p.formatLabel&&<span><PedIcon name="laptop" size={19}/>{p.formatLabel}</span>}</div><Link className="ped-button ped-button-outline" href={`/programmy/${p.slug}`} aria-label={`Подробнее: ${p.title}`}>Подробнее</Link></div></article>;
}

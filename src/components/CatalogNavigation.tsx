import Link from 'next/link';
import {directions,directionPrograms,directionPath,typePath,type ProgramType} from '@/lib/catalog';
import {collections} from '@/lib/collections';
export default function CatalogNavigation({type,direction}:{type?:ProgramType;direction?:string}){
 const parent=type&&direction ? `${typePath(type)}/${direction}` : undefined;
 const chosen=collections.filter(c=>(!type||c.type===type)&&(!parent||c.parent===parent||c.guide?.also.includes(parent)));
 return <div className="ped-catalog-navigation">
 {type&&!direction&&<details><summary>Направления обучения</summary><nav className="ped-link-grid" aria-label="Направления обучения">{directions.filter(d=>directionPrograms(type,d.id).length>0).map(d=><Link key={d.id} href={directionPath(type,d.id)}>{d.name}<span>{directionPrograms(type,d.id).length}</span></Link>)}</nav></details>}
 {chosen.length>0&&<details><summary>Подборки по теме, предмету и роли</summary><nav className="ped-link-grid" aria-label="Тематические подборки">{chosen.map(c=><Link key={c.path} href={c.path}>{c.label}<span>{c.programIds.length}</span></Link>)}</nav></details>}
 </div>;
}

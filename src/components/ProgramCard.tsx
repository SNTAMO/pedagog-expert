import Link from 'next/link';
import {typeLabel,hourLabel,type ProgramSummary} from '@/lib/catalog';
import PedIcon from './PedIcon';
import PedPhoto,{programPhoto} from './PedPhoto';
export default function ProgramCard({program,showPhoto=true}:{program:ProgramSummary;showPhoto?:boolean}){
  return (
    <article className="ped-course ped-program-card">
      <Link className="ped-program-link" href={`/programmy/${program.slug}`} aria-label={`Подробнее: ${program.title}`}>
        <header className="ped-card-heading">
          <p className="ped-course-type" data-training={program.type}>
            <PedIcon name={program.type==='pk'?'book':'diploma'} size={22}/>
            {typeLabel(program.type)}
          </p>
          <h3>{program.title}</h3>
        </header>
        <div className="ped-course-facts">
          <span><PedIcon name="clock" size={19}/>{hourLabel(program.hours)}</span>
          {program.formatLabel&&<span><PedIcon name="laptop" size={19}/>{program.formatLabel}</span>}
        </div>
        {showPhoto&&<PedPhoto name={programPhoto(program.direction,program.type)}/>}
        <p className="ped-course-description">{program.description}</p>
        <span className="ped-button ped-button-outline">Подробнее</span>
      </Link>
    </article>
  );
}

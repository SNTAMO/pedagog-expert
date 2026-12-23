/* Optimized local photoillustrations, not photographs of staff or campuses. */
/* eslint-disable @next/next/no-img-element */
export type PhotoName='hero-geometry'|'hero-study'|'preschool-studio'|'teacher-study'|'mentoring'|'learning-materials';
export function programPhoto(direction:string,type?:'pk'|'pp'):PhotoName{
 if(direction==='doshkolnoe')return type==='pk'?'learning-materials':'preschool-studio';
 if(['logopediya','psihologiya','upravlenie','vospitanie'].includes(direction))return 'mentoring';
 if(['shkolnoe','defektologiya','iskusstvo','dopolnitelnoe'].includes(direction))return 'learning-materials';
 return 'teacher-study';
}
export default function PedPhoto({name,alt='',priority=false,className='',sizes='(max-width: 700px) calc(100vw - 40px), (max-width: 1230px) 46vw, 570px'}:{name:PhotoName;alt?:string;priority?:boolean;className?:string;sizes?:string}){
 return <img className={'ped-photo '+className} src={`/images/${name}-960.webp`} srcSet={`/images/${name}-640.webp 640w, /images/${name}-960.webp 960w, /images/${name}-1440.webp 1440w`} sizes={sizes} width={1440} height={960} alt={alt} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':undefined} decoding="async"/>;
}

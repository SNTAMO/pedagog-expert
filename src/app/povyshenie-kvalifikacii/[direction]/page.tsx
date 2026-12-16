import type {Metadata} from 'next';
import {pageSeo} from '@/lib/page-seo';
import {notFound} from 'next/navigation';
import ProgramHub from '@/components/ProgramHub';
import {directions,directionPrograms,directionName} from '@/lib/programs';
export const dynamicParams=false;
export function generateStaticParams(){return directions.filter(d=>directionPrograms('pk',d.id).length>1).map(d=>({direction:d.id}));}
export async function generateMetadata({params}:{params:Promise<{direction:string}>}):Promise<Metadata>{const{direction}=await params;return pageSeo(`Повышение квалификации педагогов: ${directionName(direction)}`,`Повышение квалификации: ${directionName(direction)}. Сравните ${directionPrograms('pk',direction).length} программ по содержанию, объёму и условиям поступления. Учебные темы и итоговый документ.`,`/povyshenie-kvalifikacii/${direction}`);}
export default async function Page({params}:{params:Promise<{direction:string}>}){const{direction}=await params;if(directionPrograms('pk',direction).length<2)notFound();return <ProgramHub type="pk" direction={direction}/>;}

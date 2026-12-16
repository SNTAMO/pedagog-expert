import raw from '../../data/program-index.json';
import rawDirections from '../../data/directions.json';
export type ProgramType='pk'|'pp';
export type ProgramSummary={slug:string;type:ProgramType;direction:string;title:string;hours:string;description:string;aliases?:string[];formatLabel?:string};
export const programs=raw as ProgramSummary[];
export const directions=rawDirections;
export const typeLabel=(type:ProgramType)=>type==='pk'?'Повышение квалификации':'Профессиональная переподготовка';
export const typePath=(type:ProgramType)=>type==='pk'?'/povyshenie-kvalifikacii':'/perepodgotovka';
export const directionName=(id:string)=>directions.find(d=>d.id===id)?.name||id;
export const directionPrograms=(type:ProgramType,direction:string)=>programs.filter(p=>p.type===type&&p.direction===direction);
export const hourLabel=(hours:string)=>/\d/.test(hours)?`${hours} ак. ч.`:'Объём уточняется';
export function directionPath(type:ProgramType,direction:string){const selected=directionPrograms(type,direction);return selected.length===1?`/programmy/${selected[0].slug}`:`${typePath(type)}/${direction}`;}

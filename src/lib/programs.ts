import raw from '../../data/programs.json';
import type {ProgramSummary} from './catalog';
export {directions,typeLabel,typePath,directionName,directionPrograms,directionPath,hourLabel} from './catalog';
export type {ProgramType} from './catalog';
export type CurriculumModule={title:string;items:string[];hours?:string};
export type ProgramVariant={id:string;label:string;hours:string;topics:string[];admission:string;document:string};
export type Program=ProgramSummary&{heading?:string;compareWith?:string;controlHours?:number;audience:string;overview:string;topics:string[];outcomes:string[];admission:string;format:string;document:string;assessment:string;faq:{question:string;answer:string}[];draft:boolean;curriculum?:CurriculumModule[];variants?:ProgramVariant[]};
export const programs=raw as Program[];

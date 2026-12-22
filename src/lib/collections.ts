import raw from '../../data/collections.json';
import {programs,type ProgramType} from './catalog';
import type {PhotoName} from '@/components/PedPhoto';
export type Guide = {
  photo: PhotoName;
  mode?: 'catalog' | 'direction' | 'subject';
  shortcuts?: {href: string; label: string}[];
  groups: {id:string; title:string; label:string}[];
  cards: Record<string, {group:string; summary:string}>;
  related: {href:string; label:string}[];
  also: string[];
  contact: string;
};
export type Collection={guide?:Guide;path:string;parent:string;type?:ProgramType;label:string;title:string;description:string;intro:string;selection:string;sections:{title:string;text:string}[];faq:{question:string;answer:string}[];programIds:string[]};
export const collections=raw as Collection[];
export const getCollection=(path:string)=>collections.find(c=>c.path===path);
export const collectionPrograms=(c:Collection)=>c.programIds.map(id=>programs.find(p=>p.slug===id)).filter((p):p is (typeof programs)[number]=>!!p);

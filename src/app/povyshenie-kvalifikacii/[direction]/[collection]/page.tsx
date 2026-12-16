import {notFound} from 'next/navigation';
import {collections,getCollection} from '@/lib/collections';
import {pageSeo} from '@/lib/page-seo';
import CollectionPage from '@/components/CollectionPage';
export const dynamicParams=false;
export function generateStaticParams(){return collections.filter(c=>c.path.startsWith('/povyshenie-kvalifikacii/')&&c.path.split('/').length===4).map(c=>({direction:c.path.split('/')[2],collection:c.path.split('/')[3]}));}
export async function generateMetadata({params}:{params:Promise<{direction:string;collection:string}>}){const p=await params,c=getCollection(`/povyshenie-kvalifikacii/${p.direction}/${p.collection}`);return c?pageSeo(c.title,c.description,c.path):{};}
export default async function Page({params}:{params:Promise<{direction:string;collection:string}>}){const p=await params,c=getCollection(`/povyshenie-kvalifikacii/${p.direction}/${p.collection}`);if(!c)notFound();return <CollectionPage collection={c}/>;}

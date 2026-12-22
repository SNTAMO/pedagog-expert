import {getDirectionGuide} from '@/lib/direction-guides';
import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import CollectionPage from '@/components/CollectionPage';
import ProgramHub from '@/components/ProgramHub';
import {collections, getCollection} from '@/lib/collections';
import {pageSeo} from '@/lib/page-seo';
import {directions, directionPrograms, directionName} from '@/lib/programs';
import {typePath} from '@/lib/catalog';

const parent = typePath('pk');
type Props = {params: Promise<{direction:string}>};
export const dynamicParams = false;

export function generateStaticParams() {
  return [
    ...directions.filter(d => directionPrograms('pk',d.id).length > 1).map(d => ({direction:d.id})),
    ...collections.filter(c => c.parent === parent).map(c => ({direction:c.path.split('/')[2]}))
  ];
}

export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {direction} = await params;
  const path = `${parent}/${direction}`;
  const guide = getDirectionGuide(path);
  if (guide) return pageSeo(guide.seoTitle, guide.description, path);
  const collection = getCollection(path);
  if (collection) return pageSeo(collection.title, collection.description, path);
  return pageSeo(`Повышение квалификации педагогов: ${directionName(direction)}`,
    `Повышение квалификации: ${directionName(direction)}. Сравните ${directionPrograms('pk',direction).length} программ по содержанию, объёму и условиям поступления. Учебные темы и итоговый документ.`, path);
}

export default async function Page({params}:Props) {
  const {direction} = await params;
  const path = parent + '/' + direction;
  const collection = getDirectionGuide(path) ?? getCollection(path);
  if (collection) return <CollectionPage collection={collection}/>;
  if (directionPrograms('pk',direction).length < 2) notFound();
  return <ProgramHub type="pk" direction={direction}/>;
}

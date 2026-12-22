import type {Metadata} from 'next';
import {pageSeo} from '@/lib/page-seo';
import {notFound} from 'next/navigation';
import {getDirectionGuide} from '@/lib/direction-guides';
import CollectionPage from '@/components/CollectionPage';
import ProgramHub from '@/components/ProgramHub';
import {directions,directionPrograms,directionName} from '@/lib/programs';
export const dynamicParams=false;
export function generateStaticParams(){return directions.filter(d=>directionPrograms('pp',d.id).length>1).map(d=>({direction:d.id}));}
type Props = {params: Promise<{direction: string}>};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {direction} = await params;
  const path = '/perepodgotovka/' + direction;
  const guide = getDirectionGuide(path);
  if (guide) return pageSeo(guide.seoTitle, guide.description, path);
  const name = directionName(direction);
  const count = directionPrograms('pp', direction).length;
  return pageSeo('Переподготовка педагогов: ' + name,
    'Переподготовка: ' + name + '. Сравните ' + count + ' программ по содержанию, объёму и условиям поступления. Учебные темы и итоговый документ.', path);
}

export default async function Page({params}: Props) {
  const {direction} = await params;
  const guide = getDirectionGuide('/perepodgotovka/' + direction);
  if (guide) return <CollectionPage collection={guide}/>;
  if (directionPrograms('pp', direction).length < 2) notFound();
  return <ProgramHub type="pp" direction={direction}/>;
}

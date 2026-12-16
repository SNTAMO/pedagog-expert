import {notFound} from 'next/navigation';
import {getCollection} from '@/lib/collections';
import {pageSeo} from '@/lib/page-seo';
import CollectionPage from '@/components/CollectionPage';
const path='/programmy/logopediya';
export function generateMetadata(){const c=getCollection(path);return c?pageSeo(c.title,c.description,c.path):{};}
export default function Page(){const c=getCollection(path);if(!c)notFound();return <CollectionPage collection={c}/>;}

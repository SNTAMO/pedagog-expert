import CollectionPage from '@/components/CollectionPage';
import {getDirectionGuide} from '@/lib/direction-guides';
import {pageSeo} from '@/lib/page-seo';

const hub = getDirectionGuide('/povyshenie-kvalifikacii')!;
export const metadata = pageSeo(hub.seoTitle, hub.description, hub.path);

export default function Page() {
  return <CollectionPage collection={hub}/>;
}

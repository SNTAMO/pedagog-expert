import {breadcrumbLd, collectionPageLd, itemListLd, ldScript, organizationLd, webPageLd, websiteLd} from '@/lib/seo';
import {programs} from '@/lib/catalog';
import {CATALOG_PAGE_SIZE, catalogPagePath} from '@/lib/catalog-paging';

type Props = {
  path: string;
  name: string;
  description: string;
  items?: {name: string; url: string}[];
};

export default function PageGraph({path, name, description, items}: Props) {
  const nodes: object[] = [organizationLd(), websiteLd()];
  const page = {path, name, description};
  if (path === '/') {
    const home = webPageLd(page);
    nodes.push({...home, breadcrumb: undefined});
  } else {
    const crumbs = [{name:'Главная', href:'/'}];
    if (path.startsWith('/programmy/stranica/')) crumbs.push({name:'Каталог программ', href:'/programmy'});
    nodes.push(breadcrumbLd([...crumbs,{name,href:path}],path));
    if (items?.length) nodes.push(collectionPageLd(page),itemListLd(items,path));
    else nodes.push({...webPageLd(page), '@type': path === '/kontakty' ? 'ContactPage' : 'WebPage'});
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={ldScript(nodes)} />;
}

export function CatalogGraph({page=1}: {page?:number}) {
  const start = (page-1)*CATALOG_PAGE_SIZE;
  const items = programs.slice(start,start+CATALOG_PAGE_SIZE)
    .map(p=>({name:p.title,url:`/programmy/${p.slug}`}));
  return <PageGraph path={catalogPagePath(page)}
    name={page===1?'Программы обучения для педагогов':`Программы для педагогов, страница ${page}`}
    description={`Программы ${start+1}-${start+items.length} из ${programs.length}. Содержание, объём и условия поступления.`}
    items={items}/>;
}

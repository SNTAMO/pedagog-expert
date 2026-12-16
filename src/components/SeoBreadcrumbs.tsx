import {abs} from '@/lib/site';
export default function SeoBreadcrumbs({items}:{items:{name:string;path:string}[]}){
 const ld={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((item,i)=>({'@type':'ListItem',position:i+1,name:item.name,item:abs(item.path)}))};
 return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,'\\u003c')}}/>;
}

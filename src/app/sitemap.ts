import type { MetadataRoute } from 'next';
import {collections} from '@/lib/collections';
import {CATALOG_PAGE_SIZE,catalogPagePath} from '@/lib/catalog-paging';
import { abs } from '@/lib/site';
import { programs, directions, directionPrograms, typePath } from '@/lib/programs';
import { getAllPosts, getCategories, blogPageCount } from '@/lib/posts';

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();
  const routes = ['/', '/povyshenie-kvalifikacii', '/perepodgotovka', '/programmy', '/kak-prohodit-obuchenie', '/dokumenty', '/o-proekte', '/kontakty'];
  const groups = (['pk','pp'] as const).flatMap(type=>directions.filter(d=>directionPrograms(type,d.id).length>1).map(d=>({url:abs(`${typePath(type)}/${d.id}`)})));
  const catalog = programs.map(p => ({ url: abs(`/programmy/${p.slug}`) }));
  const blog = posts.length ? [
    { url: abs('/blog') },
    ...Array.from(new Set(posts.map(p=>p.author).filter(Boolean))).map(slug=>({url:abs(`/author/${slug}`)})),
    ...getCategories().map(c => ({ url: abs(`/blog/kategoriya/${c.slug}`) })),
    ...Array.from({ length: Math.max(0, blogPageCount() - 1) }, (_, i) => ({ url: abs(`/blog/stranica/${i + 2}`) })),
    ...posts.map(p => ({ url: abs(`/blog/${p.slug}`), ...(p.updated || p.date ? { lastModified: new Date(p.updated || p.date) } : {}) })),
  ] : [];
  return [...routes.map(path => ({ url: abs(path) })), ...groups, ...catalog, ...collections.map(c=>({url:abs(c.path)})), ...Array.from({length:Math.ceil(programs.length/CATALOG_PAGE_SIZE)-1},(_,i)=>({url:abs(catalogPagePath(i+2))})), ...blog];
}

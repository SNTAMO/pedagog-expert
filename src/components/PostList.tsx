import Link from 'next/link';
import { CardGrid, type CardItem } from '@/components/ui';
import { blogPageCount, POSTS_PER_PAGE, type Post } from '@/lib/posts';

/**
 * Лента статей и её пагинация.
 *
 * Живут отдельным файлом, а не рядом со страницей блога: файл страницы в
 * App Router может экспортировать только своё (default, metadata,
 * generateStaticParams и т. п.), и любой лишний экспорт роняет сборку с
 * «is not a valid Page export field». Общие куски — в компоненты.
 */

/** Статья → карточка. Одна функция на ленту, рубрику, автора и «Читайте также». */
export function postCard(p: Post): CardItem {
  return {
    href: `/blog/${p.slug}`,
    title: p.title,
    description: p.description,
    category: p.category,
    cover: p.cover,
    coverAlt: p.coverAlt,
    date: p.date,
    readMin: p.readMin,
  };
}

/** Лента — карточки с обложками по тем же правилам, что «Читайте также» (CardGrid). */
export function PostList({ posts }: { posts: Post[] }) {
  if (!posts.length) {
    return (
      <p className="text-ink-soft">
        Статей пока нет. Первая появится, как только фабрика положит .mdx в content/blog.
      </p>
    );
  }
  return <CardGrid items={posts.map(postCard)} headingLevel="h2" />;
}

/** Пагинация обычными ссылками: краулер должен дойти до старых статей. */
export function Pagination({ current }: { current: number }) {
  const pages = blogPageCount();
  if (pages < 2) return null;
  return (
    <nav aria-label="Страницы блога" className="mt-10 flex flex-wrap items-center gap-2">
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => {
        const href = n === 1 ? '/blog' : `/blog/stranica/${n}`;
        return n === current ? (
          <span
            key={n}
            aria-current="page"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-field bg-accent px-3 font-display font-semibold text-accent-ink"
          >
            {n}
          </span>
        ) : (
          <Link
            key={n}
            href={href}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-field border border-rule px-3 font-display transition-colors hover:border-accent hover:text-accent"
          >
            {n}
          </Link>
        );
      })}
      <span className="ml-2 text-[0.85rem] text-muted">по {POSTS_PER_PAGE} на странице</span>
    </nav>
  );
}

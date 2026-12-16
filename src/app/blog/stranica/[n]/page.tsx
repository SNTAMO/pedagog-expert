import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import { Container, Section } from '@/components/ui';
import { PostList, Pagination } from '@/components/PostList';
import { blogPageCount, getPostsPage } from '@/lib/posts';
import { breadcrumbLd, ldScript, organizationLd, webPageLd, websiteLd } from '@/lib/seo';
import { pageTitle } from '@/lib/site';


// Статья с будущим publishAt лежит в репозитории заранее (завод «выкладывает наперёд»,
// 1.27.0) и появляется в свой день без пересборки: страница перепроверяется раз в час.
export const revalidate = 3600;

/**
 * Страницы ленты со второй и дальше. Первая живёт по /blog — отдельного
 * /blog/stranica/1 нет намеренно, иначе получаются два адреса одного списка.
 */
export function generateStaticParams() {
  return Array.from({ length: blogPageCount() }, (_, i) => i + 1)
    .filter((n) => n > 1)
    .map((n) => ({ n: String(n) }));
}

export const dynamicParams = true;   // новые адреса (статья в свой день) — рендер по запросу; нет статьи — notFound()

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const { n } = await params;
  return {
    title: pageTitle(`Блог, страница ${n}`),
    alternates: { canonical: `/blog/stranica/${n}` },
  };
}

export default async function BlogPage({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const page = Number(n);
  if (!Number.isInteger(page) || page < 2 || page > blogPageCount()) notFound();

  const crumbs = [
    { name: 'Главная', href: '/' },
    { name: 'Блог', href: '/blog' },
    { name: `Страница ${page}`, href: `/blog/stranica/${page}` },
  ];
  const ld = ldScript([
    organizationLd(),
    websiteLd(),
    breadcrumbLd(crumbs, `/blog/stranica/${page}`),
    webPageLd({
      path: `/blog/stranica/${page}`,
      name: `Блог — страница ${page}`,
      description: `Материалы блога, страница ${page}.`,
    }),
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ld} />
      <Section tone="tight" className="pt-8">
        <Container>
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-5 text-[clamp(1.7rem,1.4rem+1.4vw,2.3rem)] font-semibold">
            Блог — страница {page}
          </h1>
        </Container>
      </Section>
      <Section tone="tight">
        <Container>
          <PostList posts={getPostsPage(page)} />
          <Pagination current={page} />
        </Container>
      </Section>
    </>
  );
}

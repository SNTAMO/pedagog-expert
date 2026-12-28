import {pageSeo} from '@/lib/page-seo';
import type { Metadata } from 'next';
import { getAuthor, getAuthors } from '@/lib/authors';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import { Container, Section } from '@/components/ui';
import { PostList } from '@/components/PostList';
import { getAllPosts } from '@/lib/posts';
import { pageTitle } from '@/lib/site';
import { breadcrumbLd, ldScript, organizationLd, personLd, webPageLd, websiteLd } from '@/lib/seo';


// Статья с будущим publishAt лежит в репозитории заранее (завод «выкладывает наперёд»,
// 1.27.0) и появляется в свой день без пересборки: страница перепроверяется раз в час.
export const revalidate = 3600;

/**
 * Страница автора. Пока в site.json стоит «Редакция проекта» — это честная
 * сущность; подписывать материалы выдуманным человеком с фотографией и
 * биографией нельзя ни при каких условиях.
 *
 * Авторы из общего реестра content/authors.json совпадают с authorId фабрики.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  const published = new Set(getAllPosts().map(p => p.author));
  return getAuthors().filter(a => published.has(a.slug)).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const author = getAuthor(slug);
  const name = author.name;
  return pageSeo(pageTitle(name),author.bio || `Публикации автора «${name}» о педагогике и дополнительном профессиональном образовании.`,`/author/${slug}`);
}

export default async function AuthorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const known = generateStaticParams().some((p) => p.slug === slug);
  if (!known) notFound();

  const author = getAuthor(slug);
  const name = author.name;
  const posts = getAllPosts().filter((p) => p.author === slug);
  const path = `/author/${slug}`;
  const crumbs = [
    { name: 'Главная', href: '/' },
    { name: 'Блог', href: '/blog' },
    { name, href: path },
  ];
  const ld = ldScript([
    organizationLd(),
    websiteLd(),
    personLd(slug),
    breadcrumbLd(crumbs, path),
    webPageLd({ path, name, description: author.bio || `Материалы автора «${name}».` }),
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ld} />
      <Section tone="tight" className="pt-8">
        <Container width="text">
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-5 text-[clamp(1.7rem,1.4rem+1.4vw,2.4rem)] font-semibold">{name}</h1>
          {author.role ? <p className="mt-2 text-muted">{author.role}</p> : null}
          {author.bio ? (
            <p className="mt-5 max-w-[40rem] text-ink-soft">{author.bio}</p>
          ) : null}
        </Container>
      </Section>

      {/* Материалы автора — той же сеткой карточек, что и лента: заголовок
          «Читайте также» здесь не подходит, это не блок похожих. */}
      <Section tone="tight" className="pt-0">
        <Container>
          <h2 className="mb-6 text-[clamp(1.3rem,1.15rem+0.6vw,1.6rem)] font-semibold">
            {posts.length ? 'Материалы автора' : 'Материалов пока нет'}
          </h2>
          {posts.length ? <PostList posts={posts} /> : null}
        </Container>
      </Section>
    </>
  );
}

const categoryDescription=(name:string)=>`${name}: материалы для педагогов с примерами из школы, ответами на вопросы и ссылками на источники.`;
import {pageSeo} from '@/lib/page-seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import LeadForm from '@/components/LeadForm';
import { ActionButton, Container, Faq, Section, SectionHead } from '@/components/ui';
import { PostList } from '@/components/PostList';
import { getCategories, getCategory, getPost, getPostsByCategory, type Post } from '@/lib/posts';
import { getHub } from '@/lib/hubs';
import { pageTitle, site } from '@/lib/site';
import {
  breadcrumbLd, collectionPageLd, faqLd, itemListLd, ldScript, organizationLd, websiteLd,
} from '@/lib/seo';


// Статья с будущим publishAt лежит в репозитории заранее (завод «выкладывает наперёд»,
// 1.27.0) и появляется в свой день без пересборки: страница перепроверяется раз в час.
export const revalidate = 3600;

/**
 * Страница рубрики — она же хаб кластера, когда движок его посчитал.
 *
 * Хаба нет для этой рубрики (`data/hubs/<slug>.json` отсутствует, битый или
 * ещё не создан — `hubs.min_articles` не набралось) → страница ведёт себя
 * ровно как раньше: заголовок, счётчик и лента карточек. Это НЕ временный
 * откат на время миграции — это постоянное поведение для маленьких рубрик.
 *
 * Хаб есть → сверху добавляются секции хаба, а лента статей заменяется
 * группами хаба. Ни одна статья рубрики не теряется, даже если движок
 * досчитал группы до того, как вышла свежая статья: всё, что есть в
 * `getPostsByCategory()`, но не попало ни в одну группу хаба, уезжает в
 * секцию «Новые материалы» в конце — раздел 2 плана хабов, «жизненный цикл».
 *
 * Данные хаба сверяются с живыми статьями (`bySlug`), а не берутся из его
 * JSON как есть: если статья, на которую ссылается хаб, была снята с публикации
 * между пересчётами текста, карточка на неё просто не появится — вместо
 * битой ссылки в собранном HTML.
 */

/** Рубрики считаются из статей: отдельного справочника рубрик нет — и не нужен. */
export function generateStaticParams() {
  return getCategories().map((c) => ({ cat: c.slug }));
}

export const dynamicParams = true;   // новые адреса (статья в свой день) — рендер по запросу; нет статьи — notFound()

export async function generateMetadata({ params }: { params: Promise<{ cat: string }> }): Promise<Metadata> {
  const { cat } = await params;
  const category = getCategory(cat);
  if (!category) return {};
  const hub = getHub(category.slug, category.name);
  const path = `/blog/kategoriya/${category.slug}`;
  return pageSeo(pageTitle(hub?.title || hub?.h1 || `${category.name}: статьи для педагогов`),
    hub?.description || categoryDescription(category.name),path);
}

export default async function CategoryPage({ params }: { params: Promise<{ cat: string }> }) {
  const { cat } = await params;
  const category = getCategory(cat);
  if (!category) notFound();

  const path = `/blog/kategoriya/${category.slug}`;
  const crumbs = [
    { name: 'Главная', href: '/' },
    { name: 'Блог', href: '/blog' },
    { name: category.name, href: path },
  ];

  const hub = getHub(category.slug, category.name);
  const posts = getPostsByCategory(category.slug);

  if (!hub) {
    const ld = ldScript([
      organizationLd(),
      websiteLd(),
      breadcrumbLd(crumbs, path),
      collectionPageLd({path, name:category.name, description:categoryDescription(category.name)}),
      itemListLd(posts.map(p=>({name:p.title,url:`/blog/${p.slug}`})), path),
    ]);
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={ld} />
        <Section tone="tight" className="pt-8">
          <Container>
            <Breadcrumbs items={crumbs} />
            <h1 className="mt-5 text-[clamp(1.8rem,1.5rem+1.6vw,2.5rem)] font-semibold">{category.name}</h1>
            <p className="mt-3 text-ink-soft">Материалов в рубрике: {category.count}.</p>
          </Container>
        </Section>
        <Section tone="tight">
          <Container>
            <PostList posts={posts} />
          </Container>
        </Section>
      </>
    );
  }

  // ── Хаб: статьи, которые реально существуют, сгруппированные по хабу ──────
  const bySlug = new Map<string, Post>(posts.map((p) => [p.slug, p]));
  const usedSlugs = new Set<string>();

  const groupsView = hub.groups
    .map((g) => {
      // Опорная статья группы — визуально первой; сортировка стабильна, порядок
      // остальных карточек внутри группы не меняется.
      const ordered = [...g.articles].sort((a, b) => (b.pillar ? 1 : 0) - (a.pillar ? 1 : 0));
      const articles = ordered
        .map((a) => bySlug.get(a.slug))
        .filter((p): p is Post => Boolean(p));
      articles.forEach((p) => usedSlugs.add(p.slug));
      return { id: g.id, name: g.name, articles };
    })
    .filter((g) => g.articles.length > 0);

  // Статьи рубрики, которых нет ни в одной группе хаба — новые после последней
  // раскладки. `posts` уже отсортированы по дате (getAllPosts), свежие сверху.
  const extraArticles = posts.filter((p) => !usedSlugs.has(p.slug));

  // Порядок = порядку карточек на экране: группы по очереди, потом «Новые
  // материалы». Именно это число должно совпасть с ItemList в разметке.
  const visibleArticles = [...groupsView.flatMap((g) => g.articles), ...extraArticles];
  const visibleArticleLinks = visibleArticles.map((p) => ({
    name: p.h1 || p.title,
    url: `/blog/${p.slug}`,
  }));

  const questionsView = hub.questions
    .map((q) => ({
      q: q.q,
      a: q.a,
      links: (q.source_slugs || [])
        .map((s) => bySlug.get(s) || getPost(s))
        .filter((p): p is Post => Boolean(p))
        .map((p) => ({ href: `/blog/${p.slug}`, label: p.h1 || p.title })),
    }))
    // Страж завода уже не пропускает ответ без источника (hub_guard.py), но
    // шаблон дублирует проверку: ссылка на снятую с публикации статью не
    // должна оставить вопрос без единой ссылки «Подробнее».
    .filter((q) => q.links.length > 0);

  const faqItems = hub.faq.map((f) => ({ q: f.q, a: f.a }));

  const nodes: object[] = [
    organizationLd(),
    websiteLd(),
    collectionPageLd({
      path,
      name: hub.h1 || hub.title || category.name,
      description: hub.description || `Материалы рубрики «${category.name}».`,
    }),
    itemListLd(visibleArticleLinks, path),
    breadcrumbLd(crumbs, path),
  ];
  // FAQPage только когда на странице реально есть видимый блок вопросов —
  // разметка без содержания страницы читается как обман приёмкой завода.
  if (faqItems.length) nodes.push(faqLd(faqItems, path));
  const ld = ldScript(nodes);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ld} />
      {/* Маркер хаба для гейтов и механики завода — атрибут, а не HTML-комментарий:
          JSX-комментарии не попадают в собранный HTML. С 1.27.7 без бренда завода
          (было атрибутом с названием завода — одинаковая строка на всех сайтах, отпечаток). */}
      <div data-page-type="hub">
        <Section tone="tight" className="pt-8">
          <Container>
            <Breadcrumbs items={crumbs} />
            <h1 className="mt-5 text-[clamp(1.8rem,1.5rem+1.6vw,2.5rem)] font-semibold">
              {hub.h1 || category.name}
            </h1>
            {hub.summary ? (
              hub.summary_is_fallback ? (
                // Строка стража детерминированная («N материалов: темы A, B, C») —
                // показываем скромным абзацем, без подписи «Коротко» (правило ТЗ).
                <p className="mt-3 text-ink-soft">{hub.summary}</p>
              ) : (
                <p className="mt-4 font-display text-[1.05rem] leading-relaxed text-ink-soft">
                  {hub.summary}
                </p>
              )
            ) : (
              <p className="mt-3 text-ink-soft">Материалов в рубрике: {category.count}.</p>
            )}
          </Container>
        </Section>

        {groupsView.map((g) => (
          <Section tone="tight" key={g.id}>
            <Container>
              <SectionHead title={g.name} />
              <PostList posts={g.articles} />
            </Container>
          </Section>
        ))}

        {extraArticles.length ? (
          <Section tone="tight">
            <Container>
              <SectionHead title="Новые материалы" />
              <PostList posts={extraArticles} />
            </Container>
          </Section>
        ) : null}

        {questionsView.length ? (
          <Section tone="sunk">
            <Container width="text">
              <SectionHead title="Главные вопросы" />
              <div className="space-y-8">
                {questionsView.map((q, i) => (
                  <div key={`${i}-${q.q}`}>
                    <h3 className="font-display text-[1.05rem] font-semibold">{q.q}</h3>
                    <p className="mt-2 text-ink-soft">{q.a}</p>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.92rem]">
                      {q.links.map((l) => (
                        <Link
                          key={l.href}
                          href={l.href}
                          className="underline decoration-rule-strong underline-offset-4 hover:text-accent"
                        >
                          Подробнее: {l.label}
                        </Link>
                      ))}
                    </p>
                  </div>
                ))}
              </div>
            </Container>
          </Section>
        ) : null}

        {faqItems.length ? (
          <Section tone="tight">
            <Container width="text">
              <Faq items={faqItems} />
            </Container>
          </Section>
        ) : null}

        <Section id="zayavka">
          <Container width="text">
            {hub.cta ? (
              <div className="rounded-card bg-sunk px-6 py-9 text-center sm:px-10">
                <ActionButton href={hub.cta.href} wide>{hub.cta.label}</ActionButton>
              </div>
            ) : (
              <LeadForm presetName="blog" source={`hub-${category.slug}`} title={site.cta.label} />
            )}
          </Container>
        </Section>
      </div>
    </>
  );
}

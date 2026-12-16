import {
  dateStr, extractFaq, extractHeadings, extractSources, faqFromFrontmatter, headingId,
  isPublished, parseFile, readDir, readMinutes, str, strArray, stripFaqSection,
  stripSourcesSection, wordCount, type Heading, type QA, type Source,
} from './content';
import { site } from './site';
import { getAuthor } from './authors';

/**
 * Статьи блога. Каталог и формат фронтматтера задаёт контент-фабрика завода
 * (site.config.yml → stack.content_dir = content/blog, content_format = mdx).
 * Менять их здесь нельзя: фабрика пишет файлы напрямую, и разошедшийся формат
 * означает, что новые статьи молча не появятся на сайте.
 */
export const POSTS_DIR = 'content/blog';
export const POSTS_PER_PAGE = 12;

export interface Post {
  slug: string;
  title: string;
  /** h1 фабрика пишет отдельно от title: в выдаче и на странице разные формулировки. */
  h1: string;
  description: string;
  date: string;
  updated: string;
  draftCreated?: string;
  contentApproved?: string;
  ogTitle?: string;
  category: string;
  categorySlug: string;
  tags: string[];
  author: string;
  cover: string;
  coverAlt: string;
  /** Слов в теле — без маркеров и тегов; отсюда время чтения и wordCount в разметке. */
  words: number;
  readMin: number;
  headings: Heading[];
  faq: QA[];
  /**
   * Секция «## Частые вопросы» была в теле и заменена слотом `<!-- faq -->`:
   * аккордеон рисуется на её месте (MdxBody), а не отдельным блоком после
   * текста. false — вопросы пришли из фронтматтера, блок ставит страница.
   */
  faqSlot: boolean;
  /** Первоисточники из секции «## Источники» — рисуются блоком Sources на её месте. */
  sources: Source[];
  /**
   * Медицинская статья: procedure | drug | test | condition | general — ставит
   * гейт ymyl_med завода. Непусто → страница размечается как MedicalWebPage.
   */
  medicalKind: string;
  /** Точное название процедуры, анализа, препарата — сущность `about` в разметке. */
  medicalAbout: string;
  /** authorId врача, который проверил текст, и дата проверки — только руками. */
  reviewedBy: string;
  lastReviewed: string;
  demo: boolean;
  /** Тело для рендера: FAQ и «Источники» вырезаны в слоты, маркеры `<!-- inline-cta -->` на месте. */
  content: string;
}

/** Слаг рубрики из её человеческого названия — рубрики фабрика пишет словами. */
export function categorySlug(name: string): string {
  return headingId(name);
}

function parse(file: string, raw: string, draft = false): Post | null {
  const { data, content } = parseFile(raw);
  if (!data.title) return null;
  if (draft) {
    if (process.env.NODE_ENV !== 'development' || data.draft !== true) return null;
  } else if (!isPublished(data as Record<string, unknown>)) return null;

  const slug = str(data.slug, file.replace(/\.mdx?$/, ''));
  const title = str(data.title);
  const category = str(data.category, 'Без рубрики').trim() || 'Без рубрики';
  const fmFaq = faqFromFrontmatter(data.faq);
  const bodyFaq = extractFaq(content);
  // Вопросы из тела разобрались → секцию вырезаем в слот. Не разобрались
  // (например, написаны обычными абзацами) — оставляем текст как есть:
  // потерять вопросы хуже, чем показать их плоско.
  const stripped = bodyFaq.length ? stripFaqSection(content) : { body: content, found: false };
  const sources = extractSources(stripped.body);
  const body = sources.length ? stripSourcesSection(stripped.body).body : stripped.body;
  const words = wordCount(body) + (bodyFaq.length ? bodyFaq : fmFaq).reduce((sum, item) => sum + wordCount(item.q + ' ' + item.a), 0);

  return {
    slug,
    title,
    h1: str(data.h1, title),
    description: str(data.description),
    date: dateStr(data.date),
    draftCreated: dateStr(data.draftCreated),
    contentApproved: dateStr(data.contentApproved),
    ogTitle: str(data.ogTitle, title),
    // фабрика пишет `lastmod`, руками правят `updated` — поддерживаем оба
    updated: dateStr(data.lastmod || data.updated || data.date),
    category,
    categorySlug: categorySlug(category),
    tags: strArray(data.tags),
    author: getAuthor(str(data.authorId || data.author, site.author.slug)).slug,
    cover: str(data.cover),
    coverAlt: str(data.coverAlt),
    words,
    // Время чтения считается от слов, а не пишется во фронтматтер: модель его
    // завышала («10 минут» на всех карточках при 1300 словах), поэтому поле
    // readMin фабрика не пишет намеренно, а если оно и есть — не верим.
    readMin: readMinutes(words),
    headings: extractHeadings(body),
    faq: bodyFaq.length ? bodyFaq : fmFaq,
    faqSlot: stripped.found,
    sources,
    medicalKind: str(data.medicalKind),
    medicalAbout: str(data.medicalAbout),
    reviewedBy: str(data.reviewedBy),
    lastReviewed: dateStr(data.lastReviewed),
    demo: data.demo === true,
    content: body,
  };
}

export function getAllPosts(): Post[] {
  return readDir(POSTS_DIR)
    .map(({ file, raw }) => parse(file, raw))
    .filter((p): p is Post => Boolean(p))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPost(slug: string): Post | undefined {
  return getAllPosts().find((p) => p.slug === slug);
}

export interface Category {
  slug: string;
  name: string;
  count: number;
}

/** Рубрики хаба — считаются из статей, отдельного справочника рубрик нет. */
export function getCategories(): Category[] {
  const map = new Map<string, Category>();
  for (const p of getAllPosts()) {
    const found = map.get(p.categorySlug);
    if (found) found.count += 1;
    else map.set(p.categorySlug, { slug: p.categorySlug, name: p.category, count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru'));
}

export function getCategory(slug: string): Category | undefined {
  return getCategories().find((c) => c.slug === slug);
}

export function getPostsByCategory(slug: string): Post[] {
  return getAllPosts().filter((p) => p.categorySlug === slug);
}

export function blogPageCount(): number {
  return Math.max(1, Math.ceil(getAllPosts().length / POSTS_PER_PAGE));
}

export function getPostsPage(page: number): Post[] {
  const start = (Math.max(1, page) - 1) * POSTS_PER_PAGE;
  return getAllPosts().slice(start, start + POSTS_PER_PAGE);
}

/**
 * Соседи для «Читайте также». Сначала совпадение по тегам (это ближе, чем рубрика),
 * потом своя рубрика, потом остальное — чтобы статья не висела сиротой даже на
 * сайте из трёх материалов.
 */
export function getRelated(post: Post, limit = 3): Post[] {
  const rest = getAllPosts().filter((p) => p.slug !== post.slug);
  const score = (p: Post) => {
    const shared = p.tags.filter((t) => post.tags.includes(t)).length;
    return shared * 2 + (p.categorySlug === post.categorySlug ? 1 : 0);
  };
  // Сортировка устойчива к нулевым очкам: близких нет — идут просто свежие.
  // Блок не пустует никогда (правило эталона: «добираем свежими»).
  return [...rest].sort((a, b) => score(b) - score(a) || (a.date < b.date ? 1 : -1)).slice(0, limit);
}

/** Drafts have a separate development reader; published routes never use it. */
export function getDraftPosts(): Post[] {
  if (process.env.NODE_ENV !== 'development') return [];
  return readDir(POSTS_DIR)
    .map(({ file, raw }) => parse(file, raw, true))
    .filter((p): p is Post => Boolean(p));
}

export function getDraftPost(slug: string): Post | undefined {
  return getDraftPosts().find((p) => p.slug === slug);
}

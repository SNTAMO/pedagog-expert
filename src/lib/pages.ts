import {
  dateStr, extractFaq, extractHeadings, faqFromFrontmatter, isPublished, parseFile, readDir,
  str, type Heading, type QA,
} from './content';

/** Текстовые страницы вне блога и услуг: «О проекте» и всё, что допишут руками. */
export const PAGES_DIR = 'content/pages';

export interface StaticPage {
  slug: string;
  title: string;
  h1: string;
  description: string;
  updated: string;
  headings: Heading[];
  /** Вопросы-ответы страницы: из фронтматтера либо из секции «Частые вопросы» в теле. */
  faq: QA[];
  demo: boolean;
  content: string;
}

export function getAllPages(): StaticPage[] {
  return readDir(PAGES_DIR)
    .map(({ file, raw }) => {
      const { data, content } = parseFile(raw);
      if (!data.title || !isPublished(data as Record<string, unknown>)) return null;
      const title = str(data.title);
      return {
        slug: str(data.slug, file.replace(/\.mdx?$/, '')),
        title,
        h1: str(data.h1, title),
        description: str(data.description),
        updated: dateStr(data.lastmod || data.updated || data.date),
        headings: extractHeadings(content),
        faq: faqFromFrontmatter(data.faq).length
          ? faqFromFrontmatter(data.faq)
          : extractFaq(content),
        demo: data.demo === true,
        content,
      } satisfies StaticPage;
    })
    .filter((p): p is StaticPage => Boolean(p));
}

export function getPage(slug: string): StaticPage | undefined {
  return getAllPages().find((p) => p.slug === slug);
}

import fs from 'node:fs';
import path from 'node:path';
import { baseUrl, site, type SiteAuthor } from './site';

/** Непустые строки из поля карточки: и список, и одна строка — как пишут руками. */
function list(value: unknown): string[] {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  return items.map((v) => String(v ?? '').trim()).filter(Boolean);
}

/** Shared with factory assign_authors: content/authors.json → authors[].id. */
export function getAuthors(): SiteAuthor[] {
  const filename = path.join(process.cwd(), 'content/authors.json');
  if (!fs.existsSync(filename)) return [site.author];
  const raw = JSON.parse(fs.readFileSync(filename, 'utf8')) as { authors?: Record<string, unknown>[] };
  if (!Array.isArray(raw.authors)) throw new Error('content/authors.json: ожидается массив authors');
  const authors: SiteAuthor[] = raw.authors.map((item) => {
    const slug = String(item.id || item.slug || '');
    const name = String(item.name || '');
    if (!/^[\w-]+$/.test(slug) || !name.trim()) {
      throw new Error('content/authors.json: у каждого автора нужны id и name');
    }
    return {
      slug, name, role: String(item.role || ''), bio: String(item.bio || ''), photo: String(item.photo || ''),
      credentials: list(item.credentials), awards: list(item.awards), memberOf: list(item.memberOf),
      knowsAbout: list(item.knowsAbout), sameAs: list(item.sameAs), profileUrl: String(item.profileUrl || ''),
    };
  });
  if (new Set(authors.map((a) => a.slug)).size !== authors.length) {
    throw new Error('content/authors.json: повторяющиеся id авторов');
  }
  if (!authors.some((a) => a.slug === site.author.slug)) authors.push(site.author);
  return authors;
}

export function getAuthor(slug: string): SiteAuthor {
  const author = getAuthors().find((item) => item.slug === slug);
  if (!author) throw new Error(`Неизвестный authorId «${slug}»: добавьте реальную карточку в content/authors.json`);
  return author;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Куда ведёт имя автора в байлайне. Дефолт — внутренняя `/author/<slug>`
 * стартера. Но у клиники со своим сайтом обычно уже есть страница врача (не
 * часть этого Next-приложения), и её адрес лежит в `sameAs` карточки автора —
 * если он на ТОМ ЖЕ домене, что и сайт (baseUrl / NEXT_PUBLIC_SERVER_URL),
 * это содержательнее generic-страницы стартера, туда и ведём.
 */
export function authorHref(author: SiteAuthor): string {
  const siteHost = hostOf(baseUrl);
  if (siteHost) {
    const own = (author.sameAs || []).find((u) => hostOf(u) === siteHost);
    if (own) return own;
  }
  return `/author/${author.slug}`;
}

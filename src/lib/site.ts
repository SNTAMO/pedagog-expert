import raw from '../../data/site.json';

/**
 * data/site.json — единственный источник фактов о сайте. Ни домена, ни телефона,
 * ни названия в коде быть не должно: иначе при переносе стартера на второй сайт
 * они разъезжаются по десятку файлов и остаются жить в футере чужого проекта.
 */

export type SiteMode = 'site' | 'blog';
export type ThemeName = 'teply' | 'strogiy' | 'svezhiy';

export interface SiteOrg {
  privacyEmail: string;
  legalName: string;
  inn: string;
  ogrn: string;
  address: string;
  phone: string;
  email: string;
  telegram: string;
}

export interface SiteAuthor {
  slug: string;
  name: string;
  role: string;
  bio: string;
  photo: string;
  /**
   * Регалии из content/authors.json — тот же контракт, что у assign_authors.py:
   * credentials → hasCredential, awards → award, memberOf, knowsAbout, sameAs.
   * Пустые — нормально, выдуманные — нет: в разметку уходит только заполненное.
   */
  credentials?: string[];
  awards?: string[];
  memberOf?: string[];
  knowsAbout?: string[];
  sameAs?: string[];
  profileUrl?: string;
}

export interface SiteConfig {
  mode: SiteMode;
  name: string;
  domain: string;
  tagline: string;
  theme: ThemeName;
  /** Демо-наполнение стартера. Убери вместе с примерами — плашки «пример» исчезнут. */
  demo?: boolean;
  org: SiteOrg;
  previewContacts?: { phone: string; email: string; placeholder: boolean };
  author: SiteAuthor;
  analytics: { metrikaId: string };
  nav: { label: string; href: string }[];
  cta: { label: string; href: string };
}

export const site = raw as SiteConfig;

export const isBlogMode = site.mode === 'blog';
export const isSiteMode = site.mode === 'site';

/**
 * База адресов. Из окружения, а не из site.domain: на стенде, в докере и
 * локально домен разный, а фактура сайта одна.
 */
export const baseUrl = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000')
  .trim()
  .replace(/\/+$/, '');

/**
 * Абсолютный адрес.
 *
 * ⚠️ Корень — БЕЗ слэша на конце, и это не мелочь. Next при `trailingSlash: false`
 * нормализует canonical и слэш у корня всё равно срезает: получается canonical
 * «https://site.ru» против «https://site.ru/» в карте сайта — для поиска это
 * два разных адреса одной страницы. Здесь выбран тот вид, который Next
 * навязывает в canonical, чтобы карта и canonical совпадали буквально.
 * Меняешь на слэш — включай `trailingSlash: true` в next.config.ts и проверяй
 * обе стороны разом.
 */
export function abs(path: string): string {
  if (!path || path === '/') return baseUrl;
  return `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Title длиннее 70 символов поисковик обрезает, и хвост фразы не видит никто.
 * Поэтому имя сайта приписывается к заголовку страницы ТОЛЬКО если после этого
 * укладываемся в норму; не укладываемся — оставляем сам заголовок, а совсем
 * длинный подрезаем по границе слова. Раньше здесь стоял шаблон Next
 * `%s — Имя сайта`, и он давал 75–91 символ на каждой второй странице.
 */
export const TITLE_MAX = 70;

export function pageTitle(main: string): string {
  const m = main.trim().replace(/\s+/g, ' ');
  const withName = `${m} — ${site.name}`;
  if (withName.length <= TITLE_MAX) return withName;
  if (m.length <= TITLE_MAX) return m;
  return `${m.slice(0, TITLE_MAX - 1).replace(/\s+\S*$/, '')}…`;
}

/** Title главной: имя плюс слоган, если влезают вместе; иначе одно имя. */
export function homeTitle(): string {
  const full = `${site.name} — ${site.tagline}`;
  if (full.length <= TITLE_MAX) return full;
  if (site.name.trim().length >= 15) return site.name;
  return `${full.slice(0, TITLE_MAX - 1).replace(/\s+\S*$/, '')}…`;
}

/** Индексация разрешена только явным ALLOW_INDEX=1 — «не задано» значит «нельзя». */
export const allowIndex = process.env.ALLOW_INDEX === '1';

/** Заполнено ли поле реквизитов. Незаполненные приезжают как «{{…}}» из site.json. */
export function filled(value: string | undefined | null): boolean {
  if (!value) return false;
  const v = value.trim();
  return v.length > 0 && !(v.startsWith('{') && v.endsWith('}'));
}

/** Значение реквизита либо его же плейсхолдер — показываем как есть, не подменяя. */
export function orgField(key: keyof SiteOrg): string {
  return site.org[key] || '';
}

/** В режиме blog раздела услуг нет — из меню он тоже должен исчезнуть, а не 404-ить. */
export function nav(): { label: string; href: string }[] {
  return site.nav.filter((item) => isSiteMode || !item.href.startsWith('/uslugi'));
}

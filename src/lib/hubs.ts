import fs from 'node:fs';
import path from 'node:path';

/**
 * Хабы кластеров. Движок SEO-завода пишет `data/hubs/index.json` и
 * `data/hubs/<slug>.json` (контракт — план «SEO-завод: хабы кластеров»,
 * раздел 2). Этот файл ТОЛЬКО читает данные на этапе сборки (fs, SSG) —
 * шаблон ничего не досчитывает и не зовёт модель.
 *
 * Правило устойчивости: файла нет, JSON битый, схема не совпадает —
 * `getHub()` возвращает `null`, а не бросает исключение. Рубрика в этом
 * случае остаётся обычным списком (см. kategoriya/[cat]/page.tsx) — сборка
 * сайта никогда не должна падать из-за того, что хаб ещё не посчитан.
 */

const HUBS_DIR = path.join(process.cwd(), 'data', 'hubs');

export interface HubArticleRef {
  slug: string;
  h1: string;
  description: string;
  date: string;
  pillar?: boolean;
}

export interface HubGroup {
  id: string;
  name: string;
  articles: HubArticleRef[];
}

export interface HubQuestion {
  q: string;
  a: string;
  source_slugs: string[];
}

export interface HubFaqItem {
  q: string;
  a: string;
  source_slug?: string;
}

export interface HubCta {
  type: string;
  href: string;
  label: string;
}

export interface Hub {
  schema: number;
  category: string;
  slug: string;
  title: string;
  h1: string;
  description: string;
  summary: string;
  summary_is_fallback: boolean;
  groups: HubGroup[];
  questions: HubQuestion[];
  faq: HubFaqItem[];
  cta: HubCta | null;
  article_count: number;
  updatedAt: string;
  textUpdatedAt: string;
  generator: string;
}

interface HubIndexEntry {
  file: string;
  slug: string;
  article_count: number;
  updatedAt: string;
}

interface HubIndexFile {
  schema: number;
  hubs: Record<string, HubIndexEntry>;
}

function readJsonSafe<T>(file: string): T | null {
  try {
    const raw = fs.readFileSync(file, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

let indexCache: HubIndexFile | null | undefined;

function getIndex(): HubIndexFile | null {
  if (indexCache !== undefined) return indexCache;
  indexCache = readJsonSafe<HubIndexFile>(path.join(HUBS_DIR, 'index.json'));
  return indexCache;
}

/** Сбрасывает кэш индекса — нужен только тестам, читающим fs между кейсами. */
export function _resetHubCacheForTests(): void {
  indexCache = undefined;
}

function isValidHub(v: unknown): v is Hub {
  if (!v || typeof v !== 'object') return false;
  const h = v as Record<string, unknown>;
  return typeof h.slug === 'string' && Array.isArray(h.groups);
}

/**
 * Хаб рубрики по её слагу (тому же, что в URL `/blog/kategoriya/<slug>`).
 *
 * Индекс матчится по `entry.slug`, а не по внешнему ключу словаря `hubs`:
 * ключ в контракте — человекочитаемая категория движка, а слаг рубрики на
 * сайте считает `headingId()` (см. lib/posts.ts). С 1.23.0 движок считает
 * слаг рубрики ТЕМ ЖЕ алгоритмом (hubs.category_slug() — копия TRANSLIT
 * отсюда), так что расхождения быть не должно — но `categoryName` остаётся
 * подстраховкой: хаб мог быть собран старой версией движка (до починки «щ» →
 * sch/shch, аудит Codex 28.09.2026) и не пересчитан заново. Тогда ищем по
 * внешнему ключу словаря `hubs` — это и есть человекочитаемая категория,
 * побайтно та же строка, что `Post.category`/`category.name`.
 */
export function getHub(categorySlug: string, categoryName?: string): Hub | null {
  const idx = getIndex();
  if (!idx?.hubs) return null;
  let entry = Object.values(idx.hubs).find((e) => e && e.slug === categorySlug);
  if (!entry && categoryName) entry = idx.hubs[categoryName];
  if (!entry) entry = idx.hubs[categorySlug];
  if (!entry?.file) return null;
  const hub = readJsonSafe<unknown>(path.join(HUBS_DIR, entry.file));
  if (!isValidHub(hub)) return null;
  return hub;
}

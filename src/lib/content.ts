import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

/**
 * Общая часть для всех трёх видов контента: чтение каталога, транслит якорей,
 * оглавление, разбор FAQ из тела. Формат файлов задаёт контент-фабрика завода
 * (engine/adapters/nextjs.py + publish_queue.py) — здесь его не изобретают,
 * а принимают как есть.
 */

const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i',
  й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
  у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '',
  э: 'e', ю: 'yu', я: 'ya',
};

/**
 * Якорь заголовка. Считается из ТЕКСТА заголовка, а не из поля `toc` фронтматтера:
 * фабрика заполняет это поле не всегда и своими id — тогда оглавление ссылалось бы
 * в пустоту. Одна функция и для оглавления, и для id самого заголовка, иначе ссылки
 * разъедутся при первой же правке.
 */
export function headingId(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[а-яё]/g, (ch) => TRANSLIT[ch] ?? '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'razdel';
}

export type Heading = { id: string; label: string; level: 2 | 3 };
export type QA = { q: string; a: string };

/** Служебные разделы в оглавлении не нужны — они и так внизу страницы. */
const SKIP_IN_TOC = /^(частые вопросы|читайте также|источники|вопросы и ответы)/i;

export function extractHeadings(body: string): Heading[] {
  const out: Heading[] = [];
  const re = /^(#{2,3})\s+(.+?)\s*$/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    const level = m[1].length === 2 ? 2 : 3;
    const label = m[2].replace(/[*_`]/g, '').trim();
    if (!label) continue;
    out.push({ id: headingId(label), label, level: level as 2 | 3 });
  }
  return out;
}

/** Только H2 и без служебных разделов: оглавление должно быть коротким. */
export function tocItems(headings: Heading[]): { id: string; label: string }[] {
  return headings.filter((h) => h.level === 2 && !SKIP_IN_TOC.test(h.label));
}

/**
 * Заголовок секции вопросов в теле. Один регэксп на разбор пар (extractFaq) и
 * на вырезание секции (stripFaqSection): разойдутся — вопросы попадут в
 * разметку, а на странице останутся плоским текстом, или наоборот.
 *
 * ⚠️ Не `\b` после кириллицы: без флага `u` граница слова в JS считается
 * только по ASCII, и после «…вопросы» её нет — заголовок молча не находился,
 * FAQ и «Источники» уезжали на страницу плоским текстом без разметки.
 */
export const FAQ_HEADING_RE = /^##\s+(?:Частые вопросы|Вопросы и ответы|FAQ)(?=[\s:]|$).*$/m;

/**
 * Фабрика отдаёт FAQ секцией в теле («## Частые вопросы» + вопросы жирным),
 * а не полем фронтматтера. Достаём пары, чтобы отдать FAQPage-разметку и не
 * потерять её молча. Второй заход — на случай вопросов подзаголовками (### …).
 */
export function extractFaq(body: string): QA[] {
  const section = body.split(FAQ_HEADING_RE)[1];
  if (!section) return [];
  const stopped = section.split(/^##\s+/m)[0];
  const out: QA[] = [];
  const push = (q: string, a: string) => {
    const question = q.trim();
    const answer = a.trim().replace(/\s+/g, ' ');
    if (question && answer) out.push({ q: question, a: answer });
  };

  const bold = /^\*\*(.+?)\*\*\s*\n([\s\S]*?)(?=\n\*\*|\n*$)/gm;
  let m: RegExpExecArray | null;
  while ((m = bold.exec(stopped)) !== null) push(m[1], m[2]);

  if (out.length === 0) {
    const heading = /^###\s+(.+?)\s*\n([\s\S]*?)(?=\n###\s|\n*$)/gm;
    while ((m = heading.exec(stopped)) !== null) push(m[1], m[2]);
  }
  return out;
}

/**
 * Слоты в теле материала. Это места, где вместо markdown стоит компонент:
 *
 *  · `<!-- inline-cta -->` — форма заявки. Маркер ставит фабрика между H2
 *    (engine/content-factory/site_fill.py, «ФОРМА ЗАЯВКИ В ТЕЛЕ»);
 *  · `<!-- faq -->` — аккордеон вопросов. Его ставит stripFaqSection на место
 *    секции «## Частые вопросы», чтобы вопросы рисовались <details>, а не
 *    плоским текстом «жирный вопрос + абзац».
 *
 * ⚠️ MDX (2+) HTML-комментарии не понимает: статья с `<!-- inline-cta -->`
 * роняет сборку с «Unexpected character `!` before name». Поэтому тело режется
 * на куски ПО маркерам до компиляции (см. MdxBody), а любой другой комментарий
 * просто вычищается — лучше потерять пометку, чем всю страницу.
 */
export type SlotKind = 'cta' | 'faq' | 'sources';
export type BodySegment = { kind: 'md'; text: string } | { kind: SlotKind };

export const FAQ_SLOT = '<!-- faq -->';
export const SOURCES_SLOT = '<!-- sources -->';
const SLOT_RE = /^[ \t]*<!--\s*(inline-cta|faq|sources)\s*-->[ \t]*$/gm;
const ANY_COMMENT_RE = /<!--[\s\S]*?-->/g;
const COMMENT_LINE_RE = /^\s*<!--.*-->\s*$/;

export function splitSlots(body: string): BodySegment[] {
  const out: BodySegment[] = [];
  let last = 0;
  const push = (text: string) => {
    const clean = text.replace(ANY_COMMENT_RE, '').trim();
    if (clean) out.push({ kind: 'md', text: clean });
  };
  for (const m of body.matchAll(SLOT_RE)) {
    push(body.slice(last, m.index));
    out.push({ kind: m[1] === 'inline-cta' ? 'cta' : (m[1] as SlotKind) });
    last = m.index + m[0].length;
  }
  push(body.slice(last));
  return out;
}

/**
 * Секция H2 из тела → слот. Вырезается всё до следующего H2 (или до конца),
 * сам заголовок тоже: его рисует компонент. Порт stripFaqBody из ped-college:
 * текст не меняется — меняется только раскладка.
 */
function cutSection(body: string, heading: RegExp, slot: string): { body: string; found: boolean } {
  const m = body.match(heading);
  if (!m || m.index === undefined) return { body, found: false };
  const rest = body.slice(m.index + m[0].length);
  const next = rest.search(/^##\s+/m);
  const cut = next >= 0 ? rest.slice(0, next) : rest;
  const tail = next >= 0 ? rest.slice(next) : '';
  // Маркер формы внутри вырезаемой секции (фабрика ставит третий слот после
  // «Источников») — не теряем, переносим сразу за слот.
  const kept = cut.split('\n').filter((l) => COMMENT_LINE_RE.test(l)).map((l) => l.trim());
  const after = [slot, ...kept].join('\n\n');
  return { body: `${body.slice(0, m.index).trimEnd()}\n\n${after}\n\n${tail}`.trim(), found: true };
}

/** «## Частые вопросы» → `<!-- faq -->`: аккордеон рисуется на месте секции. */
export function stripFaqSection(body: string): { body: string; found: boolean } {
  return cutSection(body, FAQ_HEADING_RE, FAQ_SLOT);
}

/**
 * Блок «Источники»: фабрика пишет его последним H2 списком ссылок на
 * первоисточники. На странице это отдельный блок (Sources), а не ещё один
 * раздел текста. Вырезаем ТОЛЬКО когда секция целиком состоит из пунктов со
 * ссылками — если писатель добавил в неё абзац, оставляем как есть, чтобы
 * ничего не потерять.
 */
export const SOURCES_HEADING_RE = /^##\s+(?:Источники|На что опираемся)(?=[\s:]|$).*$/m;
export type Source = { name: string; href: string; note?: string };

export function extractSources(body: string): Source[] {
  const section = body.split(SOURCES_HEADING_RE)[1];
  if (!section) return [];
  const lines = section.split(/^##\s+/m)[0].split('\n').map((l) => l.trim())
    .filter((l) => l && !COMMENT_LINE_RE.test(l));
  const out: Source[] = [];
  for (const line of lines) {
    // Адрес — со сбалансированными скобками (`wiki/Налог_(значения)`): `[^)\s]+` обрывал его
    // на первой `)`, строка не разбиралась, и весь блок «Источники» уходил в текст.
    const m = line.match(/^[-*+]\s+\[([^\]]+)\]\(((?:[^\s()]|\([^\s()]*\))+)\)\s*(?:[—–-]\s*(.+))?$/);
    if (!m) return [];
    out.push({ name: m[1].trim(), href: m[2].trim(), ...(m[3] ? { note: m[3].trim() } : {}) });
  }
  return out;
}

export function stripSourcesSection(body: string): { body: string; found: boolean } {
  return cutSection(body, SOURCES_HEADING_RE, SOURCES_SLOT);
}

/**
 * Слова в теле — без маркеров, тегов компонентов и markdown-обвязки. Считать
 * по `split(/\s+/)` нельзя: `<Steps items={[…]} />` и таблица из «| --- |»
 * дают сотни «слов», которых читатель не читает, и время чтения плывёт.
 */
export function wordCount(body: string): number {
  const text = body
    .replace(ANY_COMMENT_RE, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, ' ')
    .replace(/[|#*_`>\[\]()]/g, ' ');
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** ~180 слов в минуту — темп чтения русского нехудожественного текста с экрана. */
export const WORDS_PER_MINUTE = 180;

export function readMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** FAQ из фронтматтера: и `[{q,a}]`, и `[{question,answer}]` — фабрика пишет по-разному. */
export function faqFromFrontmatter(value: unknown): QA[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
    .map((x) => ({
      q: String(x.q ?? x.question ?? ''),
      a: String(x.a ?? x.answer ?? ''),
    }))
    .filter((x) => x.q && x.a);
}

export function readDir(dir: 'content/blog' | 'content/pages' | 'content/uslugi'): { file: string; raw: string }[] {
  // Anchor Next.js file tracing to the content tree when the section is dynamic.
  const full = path.join(process.cwd(), 'content', path.basename(dir));
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
    .map((file) => ({ file, raw: fs.readFileSync(path.join(full, file), 'utf8') }));
}

export function parseFile(raw: string) {
  return matter(raw);
}

/**
 * «Сегодня» — календарный день в часовом поясе сайта (SITE_TZ, по умолчанию
 * Europe/Moscow), а не по UTC. Завод назначает publishAt в том же поясе
 * (site.timezone в site.config.yml, по умолчанию тоже Москва). Пока здесь стоял
 * UTC, статья на новый день по Москве оставалась скрытой до 03:00, а западнее
 * UTC «завтрашняя» открывалась накануне. Неизвестный пояс — UTC, как раньше.
 */
export const SITE_TZ = process.env.SITE_TZ || 'Europe/Moscow';

export const today = (): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: SITE_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const d = `${get('year')}-${get('month')}-${get('day')}`;
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date().toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
};

/**
 * Дата из фронтматтера в вид «ГГГГ-ММ-ДД».
 *
 * ⚠️ Грабля, из-за которой статья может молча не появиться на сайте.
 * Фабрика пишет даты двумя разными способами: очередь публикации — строкой в
 * кавычках (`date: "2026-09-08"`), а адаптер `_compose_md` — без кавычек
 * (`date: 2026-09-08`). YAML во втором случае разбирает это не в строку, а в
 * объект Date. Без нормализации `publishAt` превращался в «Mon Sep 08», при
 * сравнении со строкой даты оказывался «в будущем», и статья не публиковалась
 * никогда. Поэтому обе формы приводятся к одному виду здесь, в одном месте.
 */
export function dateStr(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  }
  const raw = String(value).trim();
  const iso = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return iso ? iso[1] : raw;
}

/**
 * Публиковать ли материал. Два запрета, оба обязаны работать и на рендере, и в
 * карте сайта: `draft: true` и `publishAt` в будущем. Дрип-публикация фабрики
 * держится именно на втором — статья лежит в репозитории заранее, а на сайте
 * появляется в свой день.
 */
export function isPublished(data: Record<string, unknown>): boolean {
  if (data.draft === true || String(data.draft).toLowerCase() === 'true') return false;
  const at = dateStr(data.publishAt);
  if (at && at > today()) return false;
  return true;
}

export function str(value: unknown, fallback = ''): string {
  return value === undefined || value === null ? fallback : String(value);
}

export function strArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    return value.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/** Дата по-русски. Кривую строку не прячем — показываем как есть, это сигнал править контент. */
export function formatDate(value?: string): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

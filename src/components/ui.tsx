import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatDate, headingId, type Source } from '@/lib/content';

/**
 * Общие блоки страниц. Держим их в одном файле специально: пока набор мал,
 * это дешевле десятка микрофайлов, а разъехаться отступам не даёт соседство.
 *
 * Чего здесь нет и не должно появиться: карточки-обёртки вокруг всего подряд,
 * иконка в кружке над каждым заголовком, одинаковая тень на всех элементах.
 * Одинаковые по весу блоки превращают страницу в ленту прямоугольников —
 * см. knowledge/directives/anti-neuroslop-dizayn.md, раздел «Композиция».
 *
 * Линии. Один токен `--rule` на все разделители сайта, и линий над или под
 * заголовками нет нигде: секции разводит отступ или фон (`Section tone`), а не
 * рамка. На живом сайте участника нашлось семь разных линий на одной статье —
 * docs/Аудит-статьи-ironex_2026-09-08.md, п. 4.
 */

export function Container({
  children,
  width = 'page',
  className = '',
}: {
  children: ReactNode;
  width?: 'page' | 'text' | 'wide';
  className?: string;
}) {
  const max = width === 'text' ? 'max-w-[46rem]' : width === 'wide' ? 'max-w-[76rem]' : 'max-w-[64rem]';
  return <div className={`mx-auto w-full ${max} px-5 sm:px-7 ${className}`}>{children}</div>;
}

/**
 * Секция. Ритм задаётся параметром `tone`, а не одинаковым отступом у всех:
 * страница, где все секции одной высоты и с одинаковым фоном, читается как
 * шаблон независимо от того, что в ней написано.
 */
export function Section({
  children,
  id,
  tone = 'plain',
  className = '',
}: {
  children: ReactNode;
  id?: string;
  tone?: 'plain' | 'sunk' | 'tight';
  className?: string;
}) {
  const pad = tone === 'tight' ? 'py-9 sm:py-11' : 'py-14 sm:py-20';
  const bg = tone === 'sunk' ? 'bg-sunk' : '';
  return (
    <section id={id} className={`${pad} ${bg} ${className}`}>
      {children}
    </section>
  );
}

/** Заголовок секции с подводкой. Подводка необязательна — пустой абзац не рисуем. */
export function SectionHead({
  title,
  lead,
  id,
}: {
  title: string;
  lead?: string;
  id?: string;
}) {
  return (
    <header className="mb-7 max-w-[42rem]">
      <h2 id={id} className="text-[clamp(1.5rem,1.2rem+1.1vw,2.1rem)] font-semibold">
        {title}
      </h2>
      {lead ? <p className="mt-3 text-ink-soft">{lead}</p> : null}
    </header>
  );
}

/** Основное действие. На странице оно одно — второй такой же кнопки быть не должно. */
export function ActionButton({
  href,
  children,
  wide = false,
}: {
  href: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-12 items-center justify-center rounded-button bg-accent px-6 py-3 font-display text-[1.02rem] font-semibold text-accent-ink transition-colors hover:bg-accent-hover ${wide ? 'w-full sm:w-auto' : ''}`}
    >
      {children}
    </Link>
  );
}

/** Второстепенная ссылка-действие: подчёркнутая, а не вторая кнопка рядом с первой. */
export function GhostLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:decoration-accent hover:text-accent"
    >
      {children}
    </Link>
  );
}

/** Метка-«таблетка». Только для служебных подписей: рубрика, тип материала. */
export function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 font-display text-[0.78rem] font-semibold uppercase tracking-[0.08em] text-accent">
      {children}
    </span>
  );
}

/**
 * Оглавление. Стоит перед текстом: на телефоне это единственный способ понять,
 * что внутри длинной статьи, не пролистав её целиком.
 *
 * Нумерация здесь — единственная на странице: `{i + 1}` без ведущего нуля.
 * Никаких `h2::before` с номером и «01» капителью над разделами: три системы
 * нумерации на одной статье — п. 5 того же аудита.
 */
export function Toc({ items }: { items: { id: string; label: string }[] }) {
  if (items.length < 3) return null;
  return (
    <nav aria-label="Содержание статьи" className="rounded-card bg-sunk px-5 py-5 sm:px-6">
      <p className="font-display text-[0.95rem] font-semibold text-ink">Содержание</p>
      <ol className="mt-3 space-y-2 text-[0.97rem]">
        {items.map((it, i) => (
          <li key={it.id} className="flex gap-3">
            <span className="min-w-5 pt-px text-right font-display text-muted tabular-nums">{i + 1}</span>
            <a href={`#${it.id}`} className="text-ink-soft underline decoration-rule-strong underline-offset-4 hover:text-accent hover:decoration-accent">
              {it.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * Инлайн-markdown в одну строку: ссылки, жирный, код. Нужен там, где текст
 * пришёл из markdown, но рисуется компонентом, а не MDX, — ответы FAQ,
 * подписи источников. Абзацы и списки сюда не попадают намеренно: ответ на
 * вопрос — это абзац, а не статья внутри статьи.
 */
// Адрес ссылки — со сбалансированными скобками, как в CommonMark: `[^)\s]+` резал
// `…/File:Richard_sorting_the_coins_(6266119762).jpg` на первой `)` (Смагин, 13.10).
const INLINE_RE = /\[([^\]]+)\]\(((?:[^\s()]|\([^\s()]*\))+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;

export function InlineMd({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(INLINE_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    if (m[1] !== undefined) {
      const external = /^https?:\/\//i.test(m[2]);
      out.push(
        external
          ? <a key={key++} href={m[2]} target="_blank" rel="noopener">{m[1]}</a>
          : <Link key={key++} href={m[2]}>{m[1]}</Link>,
      );
    } else if (m[3] !== undefined) {
      out.push(<strong key={key++}>{m[3]}</strong>);
    } else if (m[4] !== undefined) {
      out.push(<code key={key++}>{m[4]}</code>);
    }
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/**
 * Вопросы и ответы. `details` вместо своего аккордеона: работает без JS,
 * ищется браузерным поиском по странице и открывается по якорю.
 *
 * На странице статьи рисуется НА МЕСТЕ секции «## Частые вопросы» из тела
 * (см. stripFaqSection и слот `faq` в MdxBody): те же слова, что написала
 * фабрика, но свёрнутые. Из тех же пар собирается FAQPage в JSON-LD —
 * разметка и видимые вопросы не могут разойтись.
 *
 * Первый вопрос раскрыт: свёрнутый до единого блок читается как декорация,
 * и его пролистывают (эталон пакета, article.template.html).
 */
export function Faq({
  items,
  title = 'Частые вопросы',
  id,
}: {
  items: { q: string; a: string }[];
  title?: string;
  id?: string;
}) {
  if (!items.length) return null;
  const anchor = id || headingId(title);
  return (
    <section id={anchor} aria-labelledby={`${anchor}-title`} className="faq">
      <h2 id={`${anchor}-title`}>{title}</h2>
      <div className="faq-list">
        {items.map((f, i) => (
          <details key={f.q} open={i === 0} className="faq-item">
            <summary>
              <span>{f.q}</span>
              <span aria-hidden className="faq-plus" />
            </summary>
            <div className="faq-body">
              <p><InlineMd text={f.a} /></p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

/**
 * «Источники» — первоисточники, на которые опирается статья. Рисуется на
 * месте секции «## Источники» тела (слот `sources`). Заголовок остаётся
 * H2: по нему приёмка завода находит блок (правило G6), а по внешней ссылке
 * внутри — что статья не голословна.
 */
export function Sources({ items, title = 'Источники' }: { items: Source[]; title?: string }) {
  if (!items.length) return null;
  const anchor = headingId(title);
  return (
    <section id={anchor} aria-labelledby={`${anchor}-title`} className="sources">
      <h2 id={`${anchor}-title`}>{title}</h2>
      <ul>
        {items.map((s) => (
          <li key={s.href}>
            <a href={s.href} target="_blank" rel="noopener">{s.name}</a>
            {s.note ? <span className="sources-note"> — {s.note}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Карточки материалов ─────────────────────────────────────────────────── */

export interface CardItem {
  href: string;
  title: string;
  description?: string;
  category?: string;
  cover?: string;
  coverAlt?: string;
  /** ISO-дата публикации. */
  date?: string;
  readMin?: number;
}

/**
 * Сетка карточек — лента блога, рубрика, «Читайте также», «Из блога» на
 * главной. Одна на всех, потому что грабли у сеток общие:
 *
 *  · колонок столько, сколько карточек, но не больше трёх. auto-fit при
 *    двух карточках растягивает их на всю ширину, а `repeat(2)` при трёх
 *    оставляет пустую четвёртую ячейку — сетка 2×2 с дырой (аудит, п. 2);
 *  · нечётный хвост — последняя карточка на остаток ряда (`data-tail-*`,
 *    порт fillLastRow из Петровки), одна карточка — широкая, в строку;
 *  · линии между карточками — рамки самих ячеек, а не закрашенная подложка
 *    с `gap: 1px`: подложка красит и пустые ячейки;
 *  · на телефоне — одна колонка. Кликабельные карточки в две колонки на
 *    390px — прямой пункт стоп-листа.
 * Раскладка живёт в globals.css (`.card-grid`), здесь — только данные.
 *
 * Обложки. Есть `cover` — картинка с width/height (место зарезервировано,
 * без CLS). Нет ни у одной карточки в ряду — медиа-зоны нет вообще: дефолтная
 * плашка «вместо картинки» обещает содержание, которого за ссылкой нет.
 * Нет только у части — ровная тонированная зона, чтобы ряд не рвался.
 */
export function CardGrid({
  items,
  headingLevel = 'h3',
}: {
  items: CardItem[];
  headingLevel?: 'h2' | 'h3';
}) {
  if (!items.length) return null;
  if (items.length === 1) return <WideCard item={items[0]} headingLevel={headingLevel} />;

  const n = items.length;
  const cols = Math.min(n, 3);
  const anyCover = items.some((it) => it.cover);
  return (
    <ul className="card-grid" data-cols={cols} data-tail-2={n % 2} data-tail-3={cols === 3 ? n % 3 : 0}>
      {items.map((it) => (
        <li key={it.href}>
          <Card item={it} headingLevel={headingLevel} media={anyCover} />
        </li>
      ))}
    </ul>
  );
}

function CardMeta({ item }: { item: CardItem }) {
  if (!item.date && !item.readMin) return null;
  return (
    <span className="mt-auto flex flex-wrap gap-x-2 pt-4 text-[0.82rem] text-muted">
      {item.date ? <time dateTime={item.date}>{formatDate(item.date)}</time> : null}
      {item.date && item.readMin ? <span aria-hidden>·</span> : null}
      {/* Одной строкой: `{n} мин` React разделяет комментарием <!-- -->,
          и «4<!-- --> мин» не разбирается ни приёмкой, ни регэкспом. */}
      {item.readMin ? <span>{`${item.readMin} мин чтения`}</span> : null}
    </span>
  );
}

function CardCover({ item, className }: { item: CardItem; className: string }) {
  if (item.cover) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.cover}
        alt={item.coverAlt || ''}
        width={640}
        height={400}
        loading="lazy"
        className={`${className} object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
      />
    );
  }
  return <span aria-hidden className={`${className} bg-sunk`} />;
}

function Card({
  item,
  headingLevel,
  media,
}: {
  item: CardItem;
  headingLevel: 'h2' | 'h3';
  media: boolean;
}) {
  const Heading = headingLevel;
  return (
    <Link href={item.href} className="group flex h-full flex-col transition-colors hover:bg-surface">
      {media ? (
        <span className="block aspect-[16/10] w-full overflow-hidden bg-sunk">
          <CardCover item={item} className="block h-full w-full" />
        </span>
      ) : null}
      <span className="flex flex-1 flex-col p-5">
        {item.category ? (
          <span className="font-display text-[0.82rem] font-semibold text-accent">{item.category}</span>
        ) : null}
        <Heading className="mt-2 font-display text-[1.1rem] font-semibold leading-snug group-hover:text-accent">
          {item.title}
        </Heading>
        {item.description ? (
          <span className="mt-2 line-clamp-3 text-[0.94rem] leading-relaxed text-ink-soft">{item.description}</span>
        ) : null}
        <CardMeta item={item} />
      </span>
    </Link>
  );
}

/**
 * Одна карточка — в строку: обложка слева, текст справа. Ширина обложки
 * ограничена: одна карточка, растянутая на всю сетку, превращала бы превью
 * в баннер во весь экран.
 */
function WideCard({ item, headingLevel }: { item: CardItem; headingLevel: 'h2' | 'h3' }) {
  const Heading = headingLevel;
  return (
    <Link
      href={item.href}
      className={`group grid border border-rule transition-colors hover:bg-surface ${item.cover ? 'sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)]' : ''}`}
    >
      {item.cover ? (
        <span className="block aspect-[16/10] overflow-hidden bg-sunk sm:aspect-auto sm:min-h-[190px]">
          <CardCover item={item} className="block h-full w-full" />
        </span>
      ) : null}
      <span className="flex flex-col justify-center p-5 sm:p-7">
        {item.category ? (
          <span className="font-display text-[0.82rem] font-semibold text-accent">{item.category}</span>
        ) : null}
        <Heading className="mt-2 max-w-[34ch] font-display text-[1.2rem] font-semibold leading-snug group-hover:text-accent">
          {item.title}
        </Heading>
        {item.description ? (
          <span className="mt-2 max-w-[60ch] text-[0.94rem] leading-relaxed text-ink-soft">{item.description}</span>
        ) : null}
        <CardMeta item={item} />
      </span>
    </Link>
  );
}

/**
 * «Читайте также». Заголовок ровно такой и одинаковый на всех статьях: тем же
 * заголовком движок подписывает блок, когда дописывает входящую ссылку в
 * старую статью. Три названия одного блока — три разных блока для машины.
 *
 * Стоит во всю ширину с центрированным контейнером (как `.related-block`
 * buropraktika), а не в контейнере шире колонки текста с левым заголовком —
 * иначе левый край блока уезжает от левого края статьи (аудит, п. 7).
 *
 * ⚠️ Маркер ниже не удалять: по нему аудит завода видит, что механика стоит.
 */
/* seo-zavod-related-block */
export function RelatedGrid({
  title = 'Читайте также',
  items,
  more,
}: {
  title?: string;
  items: CardItem[];
  more?: { href: string; label: string };
}) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="related-title" data-block="related">
      <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 id="related-title" className="text-[clamp(1.4rem,1.2rem+0.8vw,1.9rem)] font-semibold">{title}</h2>
        {more ? (
          <Link href={more.href} className="text-[0.94rem] text-ink-soft underline decoration-rule-strong underline-offset-4 hover:text-accent">
            {more.label}
          </Link>
        ) : null}
      </div>
      <CardGrid items={items} />
    </section>
  );
}

/* ── Байлайн, даты, плашки ───────────────────────────────────────────────── */

/**
 * Даты завёрнуты в <time datetime="ГГГГ-ММ-ДД"> — это не украшение: дату
 * словами («14 марта 2026») машина не разбирает, а свежесть материала читают
 * и поиск, и ИИ-движки, и приёмка завода. Поэтому наружу идёт человеческий
 * вид, а внутрь атрибута — машинный.
 */
export function TimeStamp({ iso, prefix }: { iso: string; prefix?: string }) {
  if (!iso) return null;
  return (
    <span>
      {prefix ? `${prefix} ` : ''}
      <time dateTime={iso}>{formatDate(iso)}</time>
    </span>
  );
}

/** «Редакция проекта» → «РП»: инициалы для аватара, когда фото нет. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Байлайн: кто написал, когда и сколько читать.
 *
 * Правило дат — одно на сайт: «Опубликовано» всегда, «Обновлено» только если
 * дата правки отличается. Одна дата с подписью «Обновлено» при равных датах
 * читается как попытка выдать старый текст за свежий (аудит, п. 1). Те же
 * два значения уходят в datePublished / dateModified разметки.
 */
export function AuthorBar({
  authorHref,
  authorName,
  authorRole,
  authorPhoto,
  publishedIso,
  updatedIso,
  readMin,
}: {
  /** Куда ведёт имя — `/author/<slug>` стартера или sameAs автора на своём домене (`lib/authors.ts::authorHref`). */
  authorHref: string;
  authorName: string;
  authorRole?: string;
  authorPhoto?: string;
  publishedIso?: string;
  updatedIso?: string;
  readMin?: number;
}) {
  const updated = updatedIso && publishedIso && updatedIso !== publishedIso ? updatedIso : '';
  return (
    <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
      <Link href={authorHref} className="group flex items-center gap-3">
        {authorPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={authorPhoto} alt="" width={44} height={44} className="size-11 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="grid size-11 place-items-center rounded-full bg-accent-soft font-display text-[0.9rem] font-semibold text-accent">
            {initials(authorName)}
          </span>
        )}
        <span className="flex flex-col">
          <span className="font-display text-[0.98rem] font-semibold text-ink group-hover:text-accent">{authorName}</span>
          {authorRole ? <span className="text-[0.85rem] text-muted">{authorRole}</span> : null}
        </span>
      </Link>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.88rem] text-muted sm:ml-auto">
        {publishedIso ? <TimeStamp iso={publishedIso} prefix="Опубликовано" /> : null}
        {updated ? (
          <>
            <span aria-hidden>·</span>
            <TimeStamp iso={updated} prefix="Обновлено" />
          </>
        ) : null}
        {readMin ? (
          <>
            {publishedIso ? <span aria-hidden>·</span> : null}
            <span>{`${readMin} мин чтения`}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}

/**
 * Плашка свежести. Даты в ней НЕТ намеренно: обе даты уже стоят в байлайне,
 * а вторая «Обновлено» под шапкой — ровно то, на что жаловались (аудит, п. 1).
 * Её задача — приглашение сообщить о неточности, а не повтор числа.
 */
export function FreshnessNotice({ children }: { children: ReactNode }) {
  return (
    <p className="mt-5 rounded-field bg-accent-soft/60 px-4 py-3 text-[0.9rem] text-ink-soft">
      {children}
    </p>
  );
}

/** Оговорка внизу материала: чем этот текст не является. */
export function Disclaimer({ children }: { children: ReactNode }) {
  return (
    <p className="mt-10 text-[0.88rem] leading-relaxed text-muted">
      {children}
    </p>
  );
}

/**
 * Плашка демо-контента. Показывается, пока в data/site.json стоит demo: true,
 * и снимается вместе с примерами. Нужна ровно затем, чтобы пример не уехал
 * в прод под видом настоящего текста.
 */
export function DemoNotice({ what = 'страница' }: { what?: string }) {
  return (
    <p className="mb-6 rounded-card border border-dashed border-rule-strong bg-sunk px-4 py-3 text-[0.9rem] text-ink-soft">
      <strong className="font-semibold text-ink">Пример — замени.</strong>{' '}
      Это демонстрационная {what} стартера на вымышленной теме. Удали файл из{' '}
      <code className="rounded bg-surface px-1">content/</code> и напиши свой материал; когда
      примеров не останется, поставь <code className="rounded bg-surface px-1">demo: false</code>{' '}
      в <code className="rounded bg-surface px-1">data/site.json</code>.
    </p>
  );
}

/**
 * Подсказка на месте будущего доказательства. Именно подсказка, а не
 * правдоподобная выдумка: логотипы, отзывы и цифры, которых у проекта нет,
 * рисовать нельзя — это не вопрос вкуса, а обман и юридический риск.
 */
export function ProofPlaceholder({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((it) => (
        <li key={it} className="rounded-card border border-dashed border-rule-strong px-4 py-3 text-[0.93rem] text-muted">
          {it}
        </li>
      ))}
    </ul>
  );
}

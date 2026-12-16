import {
  extractFaq, extractHeadings, faqFromFrontmatter, isPublished, parseFile, readDir,
  str, strArray, type Heading, type QA,
} from './content';

/**
 * Коммерческие страницы (`/uslugi/[slug]`). Живут только в режиме `site`.
 *
 * Про цену отдельно: молчания на коммерческой странице быть не должно. Либо
 * число, либо честное «по запросу» — человек, который не нашёл ни того, ни
 * другого, уходит к тому, у кого нашёл. Ровно эта же строка потом уезжает в
 * Offer в JSON-LD: цена на странице и цена в разметке обязаны совпадать,
 * иначе поиск показывает в сниппете не то, что видит человек.
 */
export const SERVICES_DIR = 'content/uslugi';

export interface Service {
  slug: string;
  title: string;
  h1: string;
  description: string;
  /** Число как строка («2500») либо пусто — тогда страница пишет «по запросу». */
  price: string;
  priceUnit: string;
  priceNote: string;
  cta: string;
  order: number;
  tags: string[];
  faq: QA[];
  faqInBody: boolean;
  related: string[];
  headings: Heading[];
  /**
   * В теле .mdx стоит блок <LeadForm/>. Тогда страница НЕ рисует свою финальную
   * форму: на коммерческой странице форма ровно одна, и это требование приёмки
   * (`commercial-one-form`), а не вкусовщина — вторая форма размывает замер и
   * почти всегда отличается от первой полями.
   */
  formInBody: boolean;
  /** В теле .mdx стоит блок <Hero/> — шаблон отдаёт ему первый экран и свой H1 не рисует. */
  heroInBody: boolean;
  demo: boolean;
  content: string;
}

/**
 * Есть ли блок в теле.
 *
 * Детект по тексту файла, а не по разбору MDX в дерево: разбор пришлось бы
 * делать дважды (здесь и при рендере), и он ломается на любой синтаксической
 * ошибке в статье — а нам нужен простой и предсказуемый ответ «да/нет».
 * Явное поле во фронтматтере (`formInBody: true`) всегда сильнее детекта:
 * блок могли положить внутрь своего компонента, и тогда автор говорит прямо.
 */
function blockInBody(content: string, name: string): boolean {
  return new RegExp(`<${name}[\\s/>]`).test(content);
}

function parse(file: string, raw: string): Service | null {
  const { data, content } = parseFile(raw);
  if (!data.title || !isPublished(data as Record<string, unknown>)) return null;
  const title = str(data.title);
  const fmFaq = faqFromFrontmatter(data.faq);
  const bodyFaq = extractFaq(content);
  return {
    slug: str(data.slug, file.replace(/\.mdx?$/, '')),
    title,
    h1: str(data.h1, title),
    description: str(data.description),
    price: str(data.price).trim(),
    priceUnit: str(data.priceUnit, '₽'),
    priceNote: str(data.priceNote),
    cta: str(data.cta),
    order: Number(data.order) || 100,
    tags: strArray(data.tags),
    faq: fmFaq.length ? fmFaq : bodyFaq,
    faqInBody: fmFaq.length === 0 && bodyFaq.length > 0,
    related: strArray(data.related),
    headings: extractHeadings(content),
    formInBody: data.formInBody === true || blockInBody(content, 'LeadForm'),
    heroInBody: data.heroInBody === true || blockInBody(content, 'Hero'),
    demo: data.demo === true,
    content,
  };
}

export function getAllServices(): Service[] {
  return readDir(SERVICES_DIR)
    .map(({ file, raw }) => parse(file, raw))
    .filter((s): s is Service => Boolean(s))
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'ru'));
}

export function getService(slug: string): Service | undefined {
  return getAllServices().find((s) => s.slug === slug);
}

/**
 * Как цена выглядит на странице. Одна функция на страницу и на разметку —
 * чтобы «2500 ₽» в тексте и в Offer не разошлись после чьей-нибудь правки.
 */
export function priceLabel(s: Service): string {
  if (!s.price) return 'по запросу';
  const digits = s.price.replace(/\s/g, '');
  const pretty = /^\d+$/.test(digits)
    ? Number(digits).toLocaleString('ru-RU').replace(/ /g, ' ')
    : s.price;
  return `${pretty} ${s.priceUnit}`.trim();
}

/** Цена для Offer: только число, иначе разметки цены не будет вообще. */
export function priceValue(s: Service): number | null {
  const digits = s.price.replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
}

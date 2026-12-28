import { getAuthor } from './authors';
import { abs, baseUrl, filled, isBlogMode, site } from './site';
import type { Post } from './posts';
import type { Service } from './services';
import { priceLabel, priceValue } from './services';
import type { QA } from './content';

/**
 * JSON-LD одним связным @graph на страницу.
 *
 * Принцип: сущности ссылаются друг на друга через @id (BlogPosting → author
 * Person → publisher Organization → isPartOf WebSite), а не тащат внутри себя
 * копии. Парсер видит один граф, а не пять несвязанных узлов.
 *
 * Чего здесь нет намеренно: aggregateRating. Разметка рейтинга без настоящих
 * отзывов — это выдуманный факт в машиночитаемом виде, то есть ровно та вещь,
 * за которую площадку снимают с расширенных сниппетов.
 */

export const ORG_ID = `${baseUrl}/#organization`;
export const WEBSITE_ID = `${baseUrl}/#website`;
export const BLOG_ID = `${baseUrl}/blog#blog`;

type LdNode = Record<string, unknown>;

/** Собирает узлы в один @graph и снимает лишний @context у вложенных. */
export function graph(nodes: object[]) {
  return {
    '@context': 'https://schema.org',
    '@graph': nodes.map((n) => {
      const copy: LdNode = { ...(n as LdNode) };
      delete copy['@context'];
      return copy;
    }),
  };
}

/** Готовая строка для dangerouslySetInnerHTML — чтобы не плодить объекты в разметке. */
export function ldScript(nodes: object[]) {
  return { __html: JSON.stringify(graph(nodes)).replace(/</g, '\\u003c') };
}

/**
 * Картинка ссылки. Обложка материала, если она есть; иначе — общая картинка
 * сайта, которую рисует `src/app/opengraph-image.tsx`.
 *
 * Зачем помощник, а не файловое соглашение Next: страница, которая задаёт свой
 * блок `openGraph` (у нас это статья и услуга — там нужны type и даты),
 * ЗАМЕЩАЕТ родительский целиком, и автоматическая картинка из него пропадает.
 * Проверяется одной строкой: `curl … | grep 'og:image'` на статье.
 */
export const DEFAULT_OG_IMAGE = '/opengraph-image';

export function ogImage(cover?: string): string {
  if (cover && cover.trim()) {
    return cover.startsWith('http') ? cover : abs(cover);
  }
  return abs(DEFAULT_OG_IMAGE);
}

export function personId(slug: string): string {
  return `${baseUrl}/author/${slug}#${slug==='redakciya'?'editorial':'person'}`;
}

/**
 * Organization. Реквизиты берём из site.json и подставляем ТОЛЬКО заполненные:
 * незаполненный плейсхолдер в разметке хуже отсутствующего поля — он выглядит
 * как настоящее значение и уезжает в индекс.
 */
export function organizationLd() {
  const org = site.org;
  const identifiers = [
    filled(org.inn) ? { '@type': 'PropertyValue', propertyID: 'ИНН', value: org.inn } : null,
    filled(org.ogrn) ? { '@type': 'PropertyValue', propertyID: 'ОГРН', value: org.ogrn } : null,
  ].filter(Boolean);

  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: site.name,
    url: baseUrl,
    description: site.tagline,
    ...(filled(org.legalName) ? { legalName: org.legalName } : {}),
    ...(filled(org.phone) ? { telephone: org.phone } : {}),
    ...(filled(org.email) ? { email: org.email } : {}),
    ...(filled(org.inn) ? { taxID: org.inn } : {}),
    ...(identifiers.length ? { identifier: identifiers } : {}),
    ...(filled(org.address)
      ? { address: { '@type': 'PostalAddress', streetAddress: org.address, addressCountry: 'RU' } }
      : {}),
  };
}

export function websiteLd() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: baseUrl,
    name: site.name,
    description: site.tagline,
    inLanguage: 'ru-RU',
    publisher: { '@id': ORG_ID },
  };
}

export function blogLd() {
  return {
    '@type': 'Blog',
    '@id': BLOG_ID,
    url: abs('/blog'),
    name: isBlogMode ? site.name : `Блог — ${site.name}`,
    description: site.tagline,
    inLanguage: 'ru-RU',
    publisher: { '@id': ORG_ID },
  };
}

/**
 * Person автора. Один узел на автора, на него ссылаются все его статьи.
 * Пока в site.json стоит «Редакция проекта» — это честная сущность, но
 * подписывать материал выдуманным человеком с фотографией нельзя.
 */
export function personLd(slug?: string) {
  const a = getAuthor(slug || site.author.slug);
  if (a.slug === 'redakciya') {
    return {
      '@type':'Organization', '@id':personId(a.slug), name:a.name,
      url:abs(`/author/${a.slug}`), description:a.bio,
      parentOrganization:{'@id':ORG_ID},
    };
  }
  // Регалии из authors.json: раньше assign_authors.py их собирал, а шаблон
  // молча выбрасывал — в разметку уезжали только имя и должность. Для
  // медицинского сайта это главное, что отличает врача от «редакции».
  // profileUrl по контракту authors.json — адрес страницы автора на этом же сайте
  // (Person.url), а не внешний профиль: в sameAs ему делать нечего.
  const sameAs = (a.sameAs || []).filter((u) => /^https?:\/\//.test(u));
  return {
    '@type': 'Person',
    '@id': personId(a.slug),
    name: a.name,
    url: abs(`/author/${a.slug}`),
    ...(a.role ? { jobTitle: a.role } : {}),
    ...(a.bio ? { description: a.bio } : {}),
    ...(a.credentials?.length
      ? {
        hasCredential: a.credentials.map((c) => ({
          '@type': 'EducationalOccupationalCredential',
          name: c,
        })),
      }
      : {}),
    ...(a.awards?.length ? { award: a.awards } : {}),
    ...(a.memberOf?.length ? { memberOf: a.memberOf.map((m) => ({ '@type': 'Organization', name: m })) } : {}),
    ...(a.knowsAbout?.length ? { knowsAbout: a.knowsAbout } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    worksFor: { '@id': ORG_ID },
  };
}

export interface Crumb {
  name: string;
  href: string;
}

export function breadcrumbLd(items: Crumb[], pagePath?: string) {
  return {
    '@type': 'BreadcrumbList',
    ...(pagePath ? { '@id': `${abs(pagePath)}#breadcrumb` } : {}),
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: abs(it.href),
    })),
  };
}

/**
 * CollectionPage — хаб рубрики (страница-подборка, не одиночный материал).
 * `@id` тот же `#webpage`, что у обычной рубрики/статьи: остальные узлы графа
 * (BreadcrumbList, FAQPage) ссылаются на него одинаково независимо от типа.
 * `mainEntity` ведёт на ItemList того же графа по `#items` — так вместо
 * дублирования списка внутри узла получается одна ссылка между двумя.
 */
export function collectionPageLd(opts: { path: string; name: string; description: string }) {
  const url = abs(opts.path);
  return {
    '@type': 'CollectionPage',
    '@id': `${url}#webpage`,
    url,
    name: opts.name,
    description: opts.description,
    inLanguage: 'ru-RU',
    isPartOf: { '@id': WEBSITE_ID },
    breadcrumb: { '@id': `${url}#breadcrumb` },
    mainEntity: { '@id': `${url}#items` },
  };
}

export interface ListItemRef {
  name: string;
  url: string;
}

/**
 * ItemList хаба. Число элементов ДОЛЖНО совпадать с числом видимых ссылок
 * на статьи на странице (проверка приёмки G8/`--hub`) — сюда попадают ровно
 * карточки групп + «Новые материалы», в том же порядке, что и на экране;
 * ссылки внутри «Главных вопросов» сюда не входят, это не карточки коллекции.
 */
export function itemListLd(items: ListItemRef[], pagePath: string) {
  const url = abs(pagePath);
  return {
    '@type': 'ItemList',
    '@id': `${url}#items`,
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      url: abs(it.url),
    })),
  };
}

export function faqLd(items: QA[], pagePath?: string) {
  return {
    '@type': 'FAQPage',
    ...(pagePath ? { '@id': `${abs(pagePath)}#faq` } : {}),
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function webPageLd(opts: { path: string; name: string; description: string }) {
  const url = abs(opts.path);
  return {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: opts.name,
    description: opts.description,
    inLanguage: 'ru-RU',
    isPartOf: { '@id': WEBSITE_ID },
    breadcrumb: { '@id': `${url}#breadcrumb` },
  };
}

/**
 * MedicalWebPage вместо WebPage — у медицинской статьи.
 *
 * Включается полем `medicalKind` во фронтматтере: его ставит гейт ymyl_med
 * завода, когда ниша сайта медицинская, — владельцу настраивать ничего не надо.
 * @id тот же, что у webPageLd, поэтому BlogPosting.mainEntityOfPage не рвётся.
 *
 * Чего здесь нет намеренно: врача-рецензента и даты проверки «по умолчанию».
 * `reviewedBy` и `lastReviewed` появляются только из фронтматтера — их ставит
 * человек, когда врач действительно прочитал текст. Рецензент, которого не было,
 * — выдуманный факт о медицинской экспертизе, хуже, чем его отсутствие.
 * Сущность `about` — только когда писатель назвал её (`medicalAbout`).
 */
const MEDICAL_TYPES: Record<string, string> = {
  procedure: 'MedicalProcedure',
  drug: 'Drug',
  test: 'MedicalTest',
  condition: 'MedicalCondition',
};

export function medicalWebPageLd(post: Post, path: string) {
  const url = abs(path);
  const entity = MEDICAL_TYPES[post.medicalKind];
  let reviewer: string | null = null;
  if (post.reviewedBy) {
    try {
      reviewer = personId(getAuthor(post.reviewedBy).slug);
    } catch {
      reviewer = null;   // рецензента нет в authors.json — не ссылаемся в пустоту
    }
  }
  return {
    '@type': 'MedicalWebPage',
    '@id': `${url}#webpage`,
    url,
    name: post.title,
    description: post.description,
    inLanguage: 'ru-RU',
    isPartOf: { '@id': WEBSITE_ID },
    breadcrumb: { '@id': `${url}#breadcrumb` },
    audience: { '@type': 'MedicalAudience', audienceType: 'Patient' },
    ...(entity && post.medicalAbout ? { about: { '@type': entity, name: post.medicalAbout } } : {}),
    ...(post.updated || post.date ? { dateModified: post.updated || post.date } : {}),
    ...(reviewer ? { reviewedBy: { '@id': reviewer } } : {}),
    ...(reviewer && post.lastReviewed ? { lastReviewed: post.lastReviewed } : {}),
  };
}

export function articleLd(post: Post) {
  const url = abs(`/blog/${post.slug}`);
  return {
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: post.h1,
    name: post.title,
    description: post.description,
    url,
    datePublished: post.date || undefined,
    dateModified: post.updated || post.date || undefined,
    inLanguage: 'ru-RU',
    articleSection: post.category,
    keywords: post.tags.join(', ') || undefined,
    // Те же слова и минуты, что на странице: разметка не имеет права
    // рассказывать машине другую историю, чем байлайн — человеку.
    wordCount: post.words,
    timeRequired: `PT${post.readMin}M`,
    ...(post.cover
      ? {
        image: {
          '@type': 'ImageObject',
          '@id': `${url}#primaryimage`,
          url: post.cover.startsWith('http') ? post.cover : abs(post.cover),
          caption: post.coverAlt || post.title,
        },
      }
      : {}),
    author: { '@id': personId(post.author) },
    publisher: { '@id': ORG_ID },
    isPartOf: { '@id': BLOG_ID },
    mainEntityOfPage: { '@id': `${url}#webpage` },
  };
}

/**
 * Service + Offer.
 *
 * Offer — ОТДЕЛЬНЫЙ узел графа со своим @id, а не объект внутри Service.
 * Это не вкусовщина: разборщики (включая приёмку завода) читают узлы верхнего
 * уровня @graph, и вложенный Offer для них попросту не существует — страница
 * выглядит как услуга без предложения. Service ссылается на него по @id.
 *
 * Цена берётся из той же функции, что рисует цену на странице: разошедшиеся
 * цена в сниппете и цена на экране — это обещание, которого сайт не выполняет.
 * Числа нет — `price` не выдумываем: пустая цена честнее выдуманной, а на
 * странице в этом случае стоит «по запросу».
 */
export function offerLd(s: Service) {
  const url = abs(`/uslugi/${s.slug}`);
  const value = priceValue(s);
  return {
    '@type': 'Offer',
    '@id': `${url}#offer`,
    url,
    name: s.h1,
    availability: 'https://schema.org/InStock',
    priceCurrency: 'RUB',
    ...(value !== null ? { price: String(value) } : {}),
    // Человеческая формулировка ровно та же, что на странице.
    description: priceLabel(s),
    offeredBy: { '@id': ORG_ID },
  };
}

export function serviceLd(s: Service) {
  const url = abs(`/uslugi/${s.slug}`);
  return {
    '@type': 'Service',
    '@id': `${url}#service`,
    name: s.h1,
    description: s.description,
    url,
    provider: { '@id': ORG_ID },
    offers: { '@id': `${url}#offer` },
  };
}

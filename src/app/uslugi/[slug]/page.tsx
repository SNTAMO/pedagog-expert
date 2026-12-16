import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import MdxBody from '@/components/MdxBody';
import LeadForm from '@/components/LeadForm';
import { Container, DemoNotice, Faq, Section } from '@/components/ui';
import { getAllServices, getService, priceLabel } from '@/lib/services';
import { isSiteMode, pageTitle, site } from '@/lib/site';
import {
  breadcrumbLd, faqLd, ldScript, offerLd, ogImage, organizationLd, serviceLd, webPageLd,
  websiteLd,
} from '@/lib/seo';

/**
 * Коммерческая страница.
 *
 * ⚠️ Метки переносятся вместе со страницей и не удаляются. seo-zavod-commercial-page
 * здесь — комментарий исходника: по нему завод узнаёт, что страница собрана по
 * эталону (engine/seo-agent/mechanics/hooks.py, COMMERCIAL_MARKERS), а в HTML он
 * не попадает. На живой странице — нейтральный атрибут data-page-type="commercial"
 * (его читает приёмка site_check). До 1.27.7 бренд завода уходил в HTML
 * комментарием и атрибутом — одинаковая строка на всех сайтах, общий отпечаток.
 */

export const dynamicParams = false;

export function generateStaticParams() {
  if (!isSiteMode) return [];
  return getAllServices().map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) return {};
  return {
    title: pageTitle(service.title),
    description: service.description,
    alternates: { canonical: `/uslugi/${service.slug}` },
    openGraph: {
      type: 'website',
      title: service.title,
      description: service.description,
      url: `/uslugi/${service.slug}`,
      images: [ogImage()],
    },
  };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  if (!isSiteMode) notFound();
  const { slug } = await params;
  const service = getService(slug);
  if (!service) notFound();

  const path = `/uslugi/${service.slug}`;
  const price = priceLabel(service);
  const crumbs = [
    { name: 'Главная', href: '/' },
    { name: 'Услуги', href: '/uslugi' },
    { name: service.title, href: path },
  ];
  const nodes: object[] = [
    organizationLd(),
    websiteLd(),
    serviceLd(service),
    offerLd(service),
    webPageLd({ path, name: service.title, description: service.description }),
    breadcrumbLd(crumbs, path),
  ];
  if (service.faq.length) nodes.push(faqLd(service.faq, path));
  const ld = ldScript(nodes);

  const related = getAllServices().filter((s) => s.slug !== service.slug);

  return (
    <div data-page-type="commercial">
      <script type="application/ld+json" dangerouslySetInnerHTML={ld} />

      {/* Первый экран. Если в теле .mdx стоит <Hero/>, экран рисует он —
          иначе на странице было бы два H1, а это ошибка структуры, а не мелочь.
          Собранная из блоков страница управляет первым экраном сама. */}
      <Section tone="tight" className="pt-8">
        <Container width="text">
          <Breadcrumbs items={crumbs} />
          {service.demo ? <div className="mt-5"><DemoNotice what="страница услуги" /></div> : null}

          {service.heroInBody ? null : (
            <>
              <h1 className="mt-5 text-[clamp(1.85rem,1.4rem+2vw,2.9rem)] font-semibold">{service.h1}</h1>
              <p className="mt-4 max-w-[38rem] text-[1.05rem] text-ink-soft">{service.description}</p>

              {/* Цена на видном месте. Молчания здесь быть не должно: либо число,
                  либо «по запросу» — и ровно то же уходит в Offer в разметке. */}
              <div className="mt-7 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="font-display text-[1.6rem] font-semibold">{price}</span>
                {service.priceNote ? <span className="text-[0.92rem] text-muted">{service.priceNote}</span> : null}
              </div>

              <div className="mt-7">
                <a
                  href="#zayavka"
                  className="inline-flex min-h-13 w-full items-center justify-center rounded-button bg-accent px-7 py-4 font-display text-[1.05rem] font-semibold text-accent-ink transition-colors hover:bg-accent-hover sm:w-auto"
                >
                  {service.cta || site.cta.label}
                </a>
                <p className="mt-3 text-[0.9rem] text-muted">
                  Перезвоним, чтобы уточнить детали. Заявка ни к чему не обязывает.
                </p>
              </div>
            </>
          )}
        </Container>
      </Section>

      {service.heroInBody ? (
        <MdxBody source={service.content} variant="blocks" />
      ) : (
        <Section tone="tight" className="pt-2">
          <Container width="text">
            <MdxBody source={service.content} />
            {service.faq.length && !service.faqInBody ? (
              <Faq items={service.faq} id={`faq-${service.slug}`} />
            ) : null}
          </Container>
        </Section>
      )}

      {related.length ? (
        <Section tone="tight" className="pt-0">
          <Container width="text">
            <p className="border-t border-rule pt-6 text-[0.94rem] text-ink-soft">
              Другие услуги:{' '}
              {related.map((r, i) => (
                <span key={r.slug}>
                  {i > 0 ? ', ' : ''}
                  <Link href={`/uslugi/${r.slug}`} className="underline decoration-rule-strong underline-offset-4 hover:text-accent">
                    {r.title}
                  </Link>
                </span>
              ))}
            </p>
          </Container>
        </Section>
      ) : null}

      {/* Форма на странице ровно одна: либо блок <LeadForm/> из тела .mdx,
          либо эта. Двух форм на коммерческой странице быть не должно —
          приёмка проверяет это отдельным пунктом. */}
      {service.formInBody ? null : (
        <Section id="zayavka" tone="sunk">
          <Container width="text">
            <LeadForm presetName="commercial" source={`uslugi-${service.slug}`} title={service.cta || undefined} />
          </Container>
        </Section>
      )}
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import { Container, Section } from '@/components/ui';
import { getAllServices, priceLabel } from '@/lib/services';
import { isSiteMode, pageTitle, site } from '@/lib/site';
import { breadcrumbLd, ldScript, organizationLd, webPageLd, websiteLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: pageTitle('Услуги и цены'),
  description: `Что делаем и сколько это стоит — ${site.name}.`,
  alternates: { canonical: '/uslugi' },
};

/** Раздела услуг в режиме blog нет — не пустая страница, а честные 404. */
export default function ServicesIndex() {
  if (!isSiteMode) notFound();

  const services = getAllServices();
  const crumbs = [
    { name: 'Главная', href: '/' },
    { name: 'Услуги', href: '/uslugi' },
  ];
  const ld = ldScript([
    organizationLd(),
    websiteLd(),
    breadcrumbLd(crumbs, '/uslugi'),
    webPageLd({ path: '/uslugi', name: 'Услуги', description: String(metadata.description) }),
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ld} />
      <Section tone="tight" className="pt-8">
        <Container>
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-5 text-[clamp(1.8rem,1.5rem+1.6vw,2.6rem)] font-semibold">Услуги</h1>
          <p className="mt-4 max-w-[42rem] text-ink-soft">
            Цена — за работу. Там, где заранее её назвать нельзя, стоит «по запросу»: это честнее,
            чем «от» с потолка.
          </p>
        </Container>
      </Section>
      <Section tone="tight" className="pt-0">
        <Container>
          {services.length ? (
            <ul className="divide-y divide-rule border-y border-rule">
              {services.map((s) => (
                <li key={s.slug}>
                  <Link href={`/uslugi/${s.slug}`} className="flex flex-col gap-2 py-7 transition-colors hover:text-accent sm:flex-row sm:items-baseline sm:gap-8">
                    <span className="font-display text-[1.2rem] font-semibold sm:w-[17rem] sm:shrink-0">{s.title}</span>
                    <span className="flex-1 text-[0.96rem] text-ink-soft">{s.description}</span>
                    <span className="font-display text-[1rem] font-semibold whitespace-nowrap">{priceLabel(s)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-soft">Страниц услуг пока нет — добавьте .mdx в content/uslugi.</p>
          )}
        </Container>
      </Section>
    </>
  );
}

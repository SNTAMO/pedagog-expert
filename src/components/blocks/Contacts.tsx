import { Container, Section, SectionHead } from '@/components/ui';
import { filled, site } from '@/lib/site';

/**
 * contacts / map — «где вы находитесь». Нужен под локальный интент: человек
 * ищет мастерскую рядом, и адрес с часами работы для него часть ответа.
 *
 * Значения по умолчанию берутся из data/site.json → org, чтобы адрес и телефон
 * не расползались по десятку страниц. Незаполненный реквизит показывается
 * своим плейсхолдером, а не прячется: сайт, который молчит про адрес, для
 * локального поиска просто не существует, и это должно быть видно сразу.
 *
 * Карты здесь нет намеренно: iframe стороннего сервиса тянет свои cookie
 * до всякого согласия. Нужна карта — ставьте её после согласия, ссылкой или
 * по нажатию.
 */
export default function Contacts({
  title = 'Где мы находимся',
  lead,
  address,
  hours,
  howToGet,
  phone,
  email,
  mapHref,
}: {
  title?: string;
  lead?: string;
  address?: string;
  hours?: string;
  howToGet?: string;
  phone?: string;
  email?: string;
  mapHref?: string;
}) {
  const rows: [string, string][] = [
    ['Адрес', address || site.org.address],
    ['Часы работы', hours || ''],
    ['Как добраться', howToGet || ''],
    ['Телефон', phone || site.org.phone],
    ['Почта', email || site.org.email],
  ].filter(([, v]) => Boolean(v)) as [string, string][];

  if (!rows.length) return null;

  return (
    <Section>
      <Container>
        <SectionHead title={title} lead={lead} />
        <dl className="divide-y divide-rule border-y border-rule">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap items-baseline gap-x-5 py-4">
              <dt className="w-36 shrink-0 font-display text-[0.86rem] uppercase tracking-[0.06em] text-muted">
                {label}
              </dt>
              <dd className={filled(value) ? 'text-ink' : 'text-muted italic'}>{value}</dd>
            </div>
          ))}
        </dl>
        {mapHref ? (
          <p className="mt-5 text-[0.95rem]">
            <a
              href={mapHref}
              rel="nofollow noopener"
              className="underline decoration-rule-strong underline-offset-4 hover:text-accent"
            >
              Открыть на карте
            </a>
          </p>
        ) : null}
      </Container>
    </Section>
  );
}

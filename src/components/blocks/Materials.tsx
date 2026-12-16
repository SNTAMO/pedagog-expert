import Link from 'next/link';
import { Container, Section } from '@/components/ui';

/**
 * materialy — «Полезные материалы». Порт секции `#materialy` эталона
 * `knowledge/templates/commercial/commercial.template.html`.
 *
 * Зачем блок: обратная перелинковка «деньги → польза». Коммерческая страница
 * не имеет права быть тупиком — тому, кто не готов оставить заявку, нужен
 * разбор его вопроса, а не второй призыв.
 *
 * ⚠️ Заголовок НЕ «Читайте также» — и менять его на это нельзя. Так на всём
 * заводе подписан блок похожих СТАТЕЙ, под ним движок дописывает входящие
 * ссылки. Два разных блока под одним именем — путаница и для машины, и для
 * читателя. Поэтому заголовок по умолчанию зашит, а переданный «Читайте
 * также» игнорируется.
 *
 * Обложек тут нет намеренно: у нового сайта настоящих картинок к статьям ещё
 * нет, а дефолтная плашка вместо обложки обещает содержание, которого за
 * ссылкой не окажется.
 */
const DEFAULT_TITLE = 'Полезные материалы';
const FORBIDDEN = /читайте\s+также/i;

export default function Materials({
  title = DEFAULT_TITLE,
  lead,
  items = [],
}: {
  title?: string;
  lead?: string;
  items?: { href: string; title: string; category?: string; note?: string }[];
}) {
  const list = items.filter((i) => i && i.href && i.title);
  if (!list.length) return null;
  const heading = FORBIDDEN.test(title) ? DEFAULT_TITLE : title;

  return (
    <Section tone="tight" id="materialy">
      <Container width="text">
        <h2 className="text-[clamp(1.3rem,1.15rem+0.6vw,1.6rem)] font-semibold">{heading}</h2>
        {lead ? <p className="mt-3 text-ink-soft">{lead}</p> : null}
        <ul className="mt-5 divide-y divide-rule border-y border-rule">
          {list.map((it) => (
            <li key={it.href}>
              <Link href={it.href} className="block py-4 transition-colors hover:bg-surface">
                {it.category ? (
                  <span className="font-display text-[0.8rem] uppercase tracking-[0.08em] text-muted">
                    {it.category}
                  </span>
                ) : null}
                <span className="mt-1 block font-display text-[1.05rem] font-semibold">{it.title}</span>
                {it.note ? <span className="mt-1 block text-[0.95rem] text-ink-soft">{it.note}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}

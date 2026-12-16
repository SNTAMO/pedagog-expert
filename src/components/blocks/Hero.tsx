import Link from 'next/link';
import { Container, Pill, Section } from '@/components/ui';

/**
 * hero — первый экран. Порт секции `.hero` из эталона пакета
 * `knowledge/templates/commercial/commercial.template.html`.
 *
 * Что перенесено дословно по смыслу и почему это нельзя выкинуть
 * (таблица «что ломается тихо» в README эталона):
 *  · целевое действие ВЫШЕ СГИБА НА ТЕЛЕФОНЕ. На разборе боевой посадочной
 *    первая кнопка лежала на 1281 px от верха при ширине экрана 390–500 px —
 *    у большинства трафика в первом экране не было действия вообще. Поэтому
 *    блок держится компактным: бейдж, заголовок, строка, кнопка;
 *  · первое действие — КНОПКА, а не форма: холодному человеку нечего писать
 *    в полях, а форма вытесняет смысл экрана;
 *  · ровно одна кнопка. Второе действие, если нужно, — тихая текстовая
 *    ссылка на цены (`secondary`), а не вторая такая же кнопка;
 *  · факты — только проверяемое и цифрой. Выдуманная цифра здесь дороже её
 *    отсутствия: её первым делом проверяет скептик и конкурент.
 *
 * Картинки в hero нет намеренно: абстракция справа «чтобы не пусто» — первый
 * признак шаблонной страницы. Нужен кадр — ставьте фото настоящей работы.
 */
type Fact = string | { value: string; label: string };

export default function Hero({
  kind,
  title,
  subtitle,
  cta,
  href = '#zayavka',
  facts = [],
  note,
  secondary,
  secondaryHref = '#ceny',
}: {
  /** Тип страницы: «Услуга», «Направление». Необязательно. */
  kind?: string;
  title: string;
  /** Обязан нести цену или честное «по запросу»: молчание про деньги в первом
   *  экране отправляет человека считать к соседу. */
  subtitle?: string;
  cta: string;
  href?: string;
  facts?: Fact[];
  note?: string;
  /** Тихая вторая ссылка из эталона («Сколько это стоит»). Не кнопка. */
  secondary?: string;
  secondaryHref?: string;
}) {
  const list = facts
    .map((f) => (typeof f === 'string' ? { value: '', label: f } : f))
    .filter((f) => f.label || f.value);

  return (
    <Section tone="tight" className="pt-2 pb-10 sm:pb-14">
      <Container width="text">
        {kind ? (
          <p className="mb-4">
            <Pill>{kind}</Pill>
          </p>
        ) : null}

        <h1 className="text-[clamp(1.85rem,1.4rem+2vw,2.9rem)] font-semibold">{title}</h1>

        {subtitle ? (
          <p className="mt-4 max-w-[36rem] text-[1.05rem] text-ink-soft">{subtitle}</p>
        ) : null}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <Link
            href={href}
            data-goal="hero_primary"
            className="inline-flex min-h-13 w-full items-center justify-center rounded-button bg-accent px-7 py-4 font-display text-[1.05rem] font-semibold text-accent-ink transition-colors hover:bg-accent-hover sm:w-auto"
          >
            {cta}
          </Link>
          {secondary ? (
            <Link
              href={secondaryHref}
              className="inline-flex min-h-11 items-center justify-center text-ink-soft underline decoration-rule-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent sm:justify-start"
            >
              {secondary}
            </Link>
          ) : null}
        </div>

        <p className="mt-3 text-[0.9rem] text-muted">
          {note || 'Перезвоним в рабочее время, чтобы уточнить детали. Заявка ни к чему не обязывает.'}
        </p>

        {/* Факты строкой через разделители, а не тремя карточками: карточка
            придаёт факту вес объекта, а это три коротких утверждения. */}
        {list.length ? (
          <ul className="mt-8 flex flex-col gap-2 border-t border-rule pt-5 text-[0.95rem] text-ink-soft sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-7">
            {list.map((f) => (
              <li key={`${f.value}${f.label}`}>
                {f.value ? <b className="font-display font-semibold text-ink">{f.value}</b> : null}
                {f.value ? ' ' : ''}
                {f.label}
              </li>
            ))}
          </ul>
        ) : null}
      </Container>
    </Section>
  );
}

import { Container, Section, SectionHead } from '@/components/ui';

/**
 * reviews — отзывы. Закрывает вопрос «а если я сомневаюсь?».
 *
 * ⚠️ Два поля обязательны: сама цитата и площадка, откуда она взята. Отзыв без
 * источника нельзя проверить, а непроверяемый отзыв на коммерческой странице
 * ничем не отличается от выдуманного — и читателем считывается так же.
 * Поэтому пункт без цитаты или без площадки просто НЕ рендерится: лучше
 * пустой блок, чем правдоподобная выдумка.
 *
 * Звёзд и сводного рейтинга здесь нет намеренно. Нарисованные звёзды — это
 * оценка, которой никто не ставил; в разметке такой рейтинг ещё и повод
 * потерять расширенный сниппет целиком.
 */
export interface ReviewItem {
  quote: string;
  /** Площадка: Яндекс Карты, 2ГИС, отраслевой каталог. Обязательно. */
  platform: string;
  /** Прямая ссылка на отзыв — если площадка её даёт. */
  href?: string;
  author?: string;
  date?: string;
}

export default function Reviews({
  title = 'Отзывы',
  lead,
  items = [],
}: {
  title?: string;
  lead?: string;
  items?: ReviewItem[];
}) {
  const list = items.filter((r) => r && r.quote?.trim() && r.platform?.trim());
  if (!list.length) {
    return null;
  }

  return (
    <Section>
      <Container width="text">
        <SectionHead title={title} lead={lead} />
        <ul className="divide-y divide-rule border-y border-rule">
          {list.map((r) => (
            <li key={r.quote.slice(0, 60)} className="py-7">
              <blockquote className="border-l-2 border-accent pl-5 font-display text-[1.08rem] leading-relaxed">
                {r.quote}
              </blockquote>
              <p className="mt-3 pl-5 text-[0.9rem] text-muted">
                {r.author ? `${r.author} · ` : ''}
                {r.href ? (
                  <a
                    href={r.href}
                    rel="nofollow noopener"
                    className="underline decoration-rule-strong underline-offset-4 hover:text-accent"
                  >
                    {r.platform}
                  </a>
                ) : (
                  r.platform
                )}
                {r.date ? ` · ${r.date}` : ''}
              </p>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}

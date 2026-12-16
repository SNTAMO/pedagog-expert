import { Container, Section, SectionHead } from '@/components/ui';

/**
 * problem-fit — «для кого / когда». Закрывает вопрос «мне подойдёт?».
 *
 * Содержание — ситуации словами клиента (из отзывов и обращений), а не
 * абстрактные преимущества. Человек узнаёт свой случай в чужой формулировке
 * и на этом принимает решение.
 *
 * Раскладка зависит от ЧИСЛА ситуаций, а не выбрана заранее: двум пунктам
 * нужна ширина, трём — равный ряд, четырём и больше — сетка, где первый
 * пункт крупнее остальных. Тройка одинаковых карточек по умолчанию — самый
 * частый признак сгенерированной страницы.
 */
type Item = string | { title: string; note?: string };

function norm(item: Item): { title: string; note?: string } {
  return typeof item === 'string' ? { title: item } : item;
}

export default function Cases({
  title = 'С чем приходят',
  lead,
  items = [],
}: {
  title?: string;
  lead?: string;
  items?: Item[];
}) {
  const list = items.map(norm).filter((i) => i.title);
  if (!list.length) return null;

  const cols = list.length === 2 ? 'sm:grid-cols-2' : list.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-3';
  const accent = list.length >= 4;

  return (
    <Section tone="sunk">
      <Container>
        <SectionHead title={title} lead={lead} />
        <ul className={`grid gap-x-8 gap-y-7 ${cols}`}>
          {list.map((it, i) => {
            const big = accent && i === 0;
            return (
              <li
                key={it.title}
                className={big ? 'sm:col-span-2 sm:border-l-2 sm:border-accent sm:pl-5' : ''}
              >
                <p className={`font-display font-semibold ${big ? 'text-[1.3rem]' : 'text-[1.05rem]'}`}>
                  {it.title}
                </p>
                {it.note ? <p className="mt-2 text-[0.95rem] text-ink-soft">{it.note}</p> : null}
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}

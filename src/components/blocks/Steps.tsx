import { Container, Section, SectionHead } from '@/components/ui';

/**
 * process — «как это проходит». Закрывает вопрос «что со мной будет?».
 *
 * У каждого шага должен быть срок: без него список превращается в обещание
 * «всё будет хорошо». Срок — это то, по чему потом можно спросить.
 *
 * Нумерованный список, а не карточки: у шагов есть порядок, и порядок должен
 * быть виден. Карточки в ряд читаются как равнозначные варианты выбора.
 */
export default function Steps({
  title = 'Как проходит работа',
  lead,
  items = [],
  id = 'kak-rabotaem',
}: {
  title?: string;
  lead?: string;
  /** Якорь секции. По умолчанию `kak-rabotaem` — как в эталоне пакета. */
  id?: string;
  items?: { title: string; note?: string }[];
}) {
  const list = items.filter((i) => i && i.title);
  if (!list.length) return null;

  return (
    <Section id={id}>
      <Container>
        <SectionHead title={title} lead={lead} />
        <ol className="divide-y divide-rule border-y border-rule">
          {list.map((it, i) => (
            <li key={it.title} className="flex gap-5 py-5 sm:gap-7">
              <span
                aria-hidden
                className="mt-0.5 w-7 shrink-0 font-display text-[1.35rem] font-semibold tabular-nums text-accent"
              >
                {i + 1}
              </span>
              <div className="flex flex-1 flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
                <p className="font-display text-[1.05rem] font-semibold">{it.title}</p>
                {it.note ? (
                  <p className="text-[0.93rem] text-muted sm:shrink-0 sm:text-right">{it.note}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}

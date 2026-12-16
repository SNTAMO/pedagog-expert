import { Container, Section, SectionHead } from '@/components/ui';

/**
 * proof — доказательства. Закрывает вопрос «кто делает и что получится?».
 *
 * ⚠️ Самый опасный блок страницы. Здесь нельзя ничего придумывать: ни цифру,
 * ни кейс, ни логотип клиента, ни награду, ни рейтинг. Придуманное
 * доказательство — это не «маркетинг», это обман, а в части случаев ещё и
 * юридический риск для владельца сайта.
 *
 * Поэтому у каждого слота два состояния. Есть настоящий документ или фото —
 * подставляем его. Нет — блок честно показывает, ЧТО сюда нужно положить
 * («фото документа», «фото до и после»), и это видно и владельцу, и приёмке.
 * Пустая рамка с подписью лучше, чем правдоподобная выдумка.
 *
 * Раскладка от числа элементов: два — широкими, три — рядом, четыре и больше —
 * сетка, где первый крупнее. Одинаковая тройка карточек по умолчанию не делается.
 *
 * Порт секции `.proofs` из `knowledge/templates/commercial/commercial.template.html`:
 * заголовок раздела, пункт «название → пояснение → ссылка на документ». Отличие
 * одно — здесь ещё есть слот под сам файл, потому что «покажите результат» без
 * картинки закрывается наполовину.
 */
export type ProofKind = 'document' | 'license' | 'before-after' | 'case';

const KIND_LABEL: Record<ProofKind, string> = {
  document: 'Документ',
  license: 'Лицензия',
  'before-after': 'До и после',
  case: 'Работа',
};

const KIND_PLACEHOLDER: Record<ProofKind, string> = {
  document: 'фото документа',
  license: 'фото лицензии',
  'before-after': 'фото до и после',
  case: 'фото работы',
};

export interface ProofItem {
  kind?: ProofKind;
  title: string;
  note?: string;
  /** Настоящий файл. Пусто — покажем рамку с подписью, что сюда положить. */
  image?: string;
  alt?: string;
  /** Ссылка на первоисточник: реестр, площадка, страница документа. */
  href?: string;
  /** Подпись ссылки. По умолчанию — «Открыть первоисточник». */
  docLabel?: string;
}

export default function Proof({
  title = 'Чем подтверждаем',
  lead = 'Только то, что можно открыть и проверить. Пустые рамки — места, куда нужно положить настоящий файл.',
  items = [],
  id = 'dokazatelstva',
}: {
  title?: string;
  lead?: string;
  items?: ProofItem[];
  /** Якорь секции. По умолчанию `dokazatelstva` — как в эталоне пакета. */
  id?: string;
}) {
  const list = items.filter((i) => i && i.title);
  if (!list.length) return null;

  const cols = list.length === 2 ? 'sm:grid-cols-2' : list.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-3';
  const accent = list.length >= 4;

  return (
    <Section id={id}>
      <Container>
        <SectionHead title={title} lead={lead} />
        <ul className={`grid gap-x-7 gap-y-8 ${cols}`}>
          {list.map((it, i) => {
            const kind = it.kind || 'document';
            const big = accent && i === 0;
            return (
              <li key={it.title} className={big ? 'sm:col-span-2' : ''}>
                {it.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={it.image}
                    alt={it.alt || it.title}
                    loading="lazy"
                    className={`w-full rounded-media object-cover ${big ? 'aspect-[16/9]' : 'aspect-[4/3]'}`}
                  />
                ) : (
                  <div
                    className={`flex items-center justify-center rounded-media border border-dashed border-rule-strong bg-sunk text-[0.9rem] text-muted ${big ? 'aspect-[16/9]' : 'aspect-[4/3]'}`}
                  >
                    {KIND_PLACEHOLDER[kind]}
                  </div>
                )}
                <p className="mt-3 font-display text-[0.78rem] font-semibold uppercase tracking-[0.09em] text-muted">
                  {KIND_LABEL[kind]}
                </p>
                <p className={`mt-1 font-display font-semibold ${big ? 'text-[1.2rem]' : 'text-[1.02rem]'}`}>
                  {it.title}
                </p>
                {it.note ? <p className="mt-1 text-[0.93rem] text-ink-soft">{it.note}</p> : null}
                {it.href ? (
                  <p className="mt-2 text-[0.9rem]">
                    <a
                      href={it.href}
                      className="underline decoration-rule-strong underline-offset-4 hover:text-accent"
                    >
                      {it.docLabel || 'Открыть первоисточник'}
                    </a>
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}

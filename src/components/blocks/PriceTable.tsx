import { Container, Section, SectionHead } from '@/components/ui';

/**
 * prices — цены. Закрывает вопрос «сколько стоит именно у меня?».
 *
 * Настоящая таблица, а не карточки-плитки: у цен есть колонки, и сравнивать
 * их глазами по строкам быстрее, чем по разбросанным плашкам. На узком экране
 * строки становятся карточками (.table-scroll, подписи — data-label), страница не едет вбок.
 *
 * Пустая цена превращается в «по запросу», а не исчезает: строка без цены и
 * без пометки — это то же молчание, из-за которого человек уходит считать
 * к конкуренту. «от» допускается только вместе с пояснением, что входит.
 *
 * Порт секции `#ceny` эталона `knowledge/templates/commercial/`. Оттуда же
 * требование, которое легко потерять: если у строки есть своё целевое действие
 * (тариф, пакет), у неё должны быть СВОЯ кнопка и СВОЙ `source` — иначе потом
 * не понять, какой тариф вообще продаёт. Задаётся полями `cta` и `source`.
 */
export default function PriceTable({
  title = 'Цены',
  lead,
  note,
  rows = [],
  id = 'ceny',
}: {
  title?: string;
  lead?: string;
  note?: string;
  /** Якорь секции. По умолчанию `ceny` — как в эталоне пакета. */
  id?: string;
  rows?: {
    name: string;
    price?: string;
    unit?: string;
    note?: string;
    /** Своё действие у строки-тарифа. */
    cta?: string;
    href?: string;
    /** Своя метка точки захвата — без неё непонятно, какой тариф продаёт. */
    source?: string;
  }[];
}) {
  const list = rows.filter((r) => r && r.name);
  if (!list.length) return null;
  const hasCta = list.some((r) => r.cta);

  return (
    <Section tone="sunk" id={id}>
      <Container>
        <SectionHead title={title} lead={lead} />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Работа</th>
                <th scope="col">Стоимость</th>
                <th scope="col">Что учесть</th>
                {hasCta ? <th scope="col"><span className="sr-only">Действие</span></th> : null}
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const price = (r.price || '').trim();
                return (
                  <tr key={r.name}>
                    <td className="font-medium">{r.name}</td>
                    <td data-label="Стоимость" className="whitespace-nowrap font-display font-semibold">
                      {price ? `${price} ${r.unit || '₽'}`.trim() : 'по запросу'}
                    </td>
                    <td data-label="Что учесть" className="text-ink-soft">{r.note || '—'}</td>
                    {hasCta ? (
                      <td className="whitespace-nowrap">
                        {r.cta ? (
                          <a
                            href={r.href || '#zayavka'}
                            data-source={r.source || `price-${r.name}`}
                            className="inline-flex min-h-11 items-center rounded-button bg-accent px-4 font-display text-[0.92rem] font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
                          >
                            {r.cta}
                          </a>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {note ? <p className="mt-4 text-[0.9rem] text-muted">{note}</p> : null}
      </Container>
    </Section>
  );
}

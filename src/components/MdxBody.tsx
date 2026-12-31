const diagramSize:Record<string,{width:number;height:number}>={
  '/images/editorial/formy-promezhutochnoy-attestatsii-uchashchikhsya-v-shkole-1-diagram.svg':{width:600,height:637},
  '/images/editorial/formy-promezhutochnoy-attestatsii-uchashchikhsya-v-shkole-2-diagram.svg':{width:600,height:701},
  '/images/editorial/kak-vybrat-kursy-povysheniya-kvalifikatsii-pedagogu-1-diagram.svg':{width:600,height:701},
  '/images/editorial/kak-vybrat-kursy-povysheniya-kvalifikatsii-pedagogu-2-diagram.svg':{width:600,height:669},
  '/images/ppk-school-diagram.svg':{width:468,height:699},
  '/images/activity-rectangles-diagram.webp':{width:1408,height:840}
};
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import { Fragment, type ReactNode } from 'react';
import { headingId, splitSlots } from '@/lib/content';
import remarkChecklist from '@/lib/remark-checklist';
import remarkTableLabels from '@/lib/remark-table-labels';
import * as blocks from '@/components/blocks';

/**
 * Тело материала из .mdx.
 *
 * remark-gfm обязателен: без него таблицы и списки из статей фабрики
 * приезжают сырым текстом («| Показатель | Что показывает |»), а фабрика
 * пишет именно с таблицами.
 *
 * Якоря заголовков считает та же функция, что и оглавление, — иначе ссылки
 * оглавления начнут вести в пустоту после первой же правки заголовка.
 *
 * Блоки коммерческой страницы (Hero, Steps, PriceTable, …) отдаются в MDX
 * картой компонентов: страница услуги собирается из них, а не пишется React'ом
 * заново на каждой услуге. Список и порядок — src/components/blocks/index.ts.
 *
 * `variant`:
 *  · 'text'   — сплошной текст в колонку 65–75 символов (статьи, юр-страницы);
 *  · 'blocks' — секции блоков во всю ширину, обычный markdown между ними всё
 *    равно ложится в колонку и совпадает по краям с контейнером блока.
 *
 * `slots` — что рисовать на месте маркеров тела (см. splitSlots в lib/content):
 *  · `cta` вместо `<!-- inline-cta -->` — форма заявки, которую фабрика ставит
 *    между H2. Маркер в самом конце тела (после «Источников») не рисуется:
 *    сразу под статьёй стоит финальная форма страницы, и две формы подряд —
 *    ровно то, чего избегаем;
 *  · `faq` вместо `<!-- faq -->` — аккордеон вопросов на месте секции;
 *  · `sources` вместо `<!-- sources -->` — блок первоисточников.
 * Слот не передан — маркер молча снимается. Раньше он ронял сборку.
 */
function plainText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(plainText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return plainText((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

const components = {
  ...blocks,
  h2: (props: React.ComponentProps<'h2'>) => <h2 id={headingId(plainText(props.children))} {...props} />,
  h3: (props: React.ComponentProps<'h3'>) => <h3 id={headingId(plainText(props.children))} {...props} />,
  // Обёртка таблицы: рамка и порог «таблица → карточки» по её ширине (globals.css).
  // Прокрутки вбок нет нигде: тесно — строки карточками с подписями (remark-table-labels).
  table: (props: React.ComponentProps<'table'>) => (
    <div className="table-scroll">
      <table {...props} />
    </div>
  ),
  img: (props: React.ComponentProps<'img'>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...(typeof props.src==="string" ? diagramSize[props.src] : {})} {...props} alt={props.alt || ''} loading="lazy" className="rounded-media" />
  ),
  // Внешние ссылки («Источники», первоисточники) — в новой вкладке: читатель
  // возвращается к статье, а не теряет её. rel только noopener: ссылка на
  // первоисточник ставится осознанно, обнулять её nofollow незачем.
  a: (props: React.ComponentProps<'a'>) => {
    const external = /^https?:\/\//i.test(props.href || '');
    return external
      ? <a {...props} target="_blank" rel="noopener" />
      : <a {...props} />;
  },
};

/**
 * ⚠️ `blockJS: false` — обязателен, и вот почему.
 *
 * next-mdx-remote с версии 6 по умолчанию вырезает из MDX ВСЕ JS-выражения,
 * включая значения атрибутов: `<Steps items={[…]} />` превращается в
 * `<Steps />`. Ошибки при этом нет никакой — блок просто молча приходит без
 * данных и рисует пустоту. Полдня уходит на поиск, потому что и сборка
 * зелёная, и разметка компилируется правильно (проверяется одной строкой:
 * `compile()` из @mdx-js/mdx показывает нужные пропсы).
 *
 * Защита от опасного кода при этом остаётся: `blockDangerousJS` не трогаем,
 * и он по-прежнему режет обращения к eval, Function, process, require, fs и
 * прочим способам выйти за пределы разметки.
 *
 * Уместно это потому, что .mdx здесь — файлы своего репозитория: их пишет
 * контент-фабрика и владелец сайта, а не посетитель. Если вы когда-нибудь
 * начнёте рендерить этим компонентом присланный снаружи markdown — верните
 * `blockJS: true` и передавайте данные блоков не выражениями, а строками.
 */
const options = {
  mdxOptions: { remarkPlugins: [remarkGfm, remarkChecklist, remarkTableLabels] },
  blockJS: false,
};

export interface BodySlots {
  cta?: ReactNode;
  faq?: ReactNode;
  sources?: ReactNode;
}

export default function MdxBody({
  source,
  variant = 'text',
  slots,
}: {
  source: string;
  variant?: 'text' | 'blocks';
  slots?: BodySlots;
}) {
  const segments = splitSlots(source);
  const last = segments.length - 1;
  return (
    <div className={variant === 'blocks' ? 'mdx-blocks' : 'prose'}>
      {segments.map((seg, i) => {
        if (seg.kind === 'md') {
          return (
            <Fragment key={i}>
              <MDXRemote source={seg.text} components={components} options={options} />
            </Fragment>
          );
        }
        if (seg.kind === 'faq') return <Fragment key={i}>{slots?.faq ?? null}</Fragment>;
        if (seg.kind === 'sources') return <Fragment key={i}>{slots?.sources ?? null}</Fragment>;
        // Маркер формы последним в теле — снимаем (см. комментарий выше).
        if (i === last) return null;
        return <Fragment key={i}>{slots?.cta ?? null}</Fragment>;
      })}
    </div>
  );
}

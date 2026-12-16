import { Container, Faq as FaqList, Section } from '@/components/ui';
import { faqLd, ldScript } from '@/lib/seo';

/**
 * faq — остаточные возражения. Ставится ближе к концу, перед заявкой.
 *
 * ⚠️ Про разметку. `schema` по умолчанию ВЫКЛЮЧЕН, и это не осторожность ради
 * осторожности: страница услуги уже собирает FAQPage из фронтматтера `faq` в
 * общий граф. Если блок из тела добавит второй FAQPage, на странице окажется
 * два конкурирующих узла об одном и том же — типичная причина, по которой
 * поиск перестаёт показывать расширенный сниппет вообще.
 *
 * Когда что:
 *  · вопросы в ФРОНТМАТТЕРЕ `faq` — разметку делает страница, блок не нужен
 *    (или нужен только для вида, тогда schema не трогаем);
 *  · вопросы ТОЛЬКО в теле через <Faq items={…} /> — ставим schema, иначе
 *    FAQPage на странице не будет вообще.
 */
export default function Faq({
  title = 'Частые вопросы',
  items = [],
  schema = false,
  id = 'faq',
}: {
  title?: string;
  items?: { q: string; a: string }[];
  schema?: boolean;
  id?: string;
}) {
  const list = items.filter((f) => f && f.q && f.a);
  if (!list.length) return null;
  const ld = schema ? ldScript([faqLd(list)]) : null;

  return (
    <Section tone="tight" id={id}>
      <Container width="text">
        {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={ld} /> : null}
        <FaqList items={list} title={title} id={id} />
      </Container>
    </Section>
  );
}

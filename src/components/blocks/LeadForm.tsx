import { Container, Section } from '@/components/ui';
import Form from '@/components/LeadForm';

/**
 * lead-form — целевое действие. Та же самая форма, что стоит внизу страницы
 * услуги: второй реализации формы на сайте нет и быть не должно.
 *
 * ⚠️ На коммерческой странице форма ровно одна. Поэтому шаблон услуги рисует
 * свою финальную форму ТОЛЬКО если в теле .mdx нет этого блока — определяется
 * по самому тексту файла (см. `formInBody` в src/lib/services.ts). Поставили
 * <LeadForm /> в MDX — управляете местом формы сами.
 *
 * Проп называется `preset`, а не `presetName`: в MDX это пишет человек, и
 * короткое имя читается лучше. Набор пресетов — src/lib/lead-presets.ts.
 */
export default function LeadFormBlock({
  preset = 'commercial',
  source,
  title,
  id = 'zayavka',
}: {
  preset?: string;
  source?: string;
  title?: string;
  id?: string;
}) {
  return (
    <Section id={id} tone="sunk">
      <Container width="text">
        <Form presetName={preset} source={source} title={title} />
      </Container>
    </Section>
  );
}

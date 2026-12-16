import LeadForm from '@/components/LeadForm';

/**
 * Врезка с формой внутри статьи — то, что рисуется на месте маркера
 * `<!-- inline-cta -->` контент-фабрики (см. MdxBody, слот `cta`).
 *
 * Почему врезка, а не баннер: правило из knowledge/conversion-ux/09 —
 * инлайн-CTA один, после того абзаца, где читатель понял проблему, и
 * «оформленный как врезка, не как баннер». Поверхность — мягкий тон акцента
 * без рамки: рамка здесь уже у таблиц, а полоса слева — у цитат; третий вид
 * той же линии на одной странице читался бы как ещё один тип блока.
 *
 * `data-cta="inline"` — по нему приёмка завода видит, что маркер отрисован,
 * а не потерян (аудит 2026-09-08, правило G4).
 */
export default function InlineCta({ source, presetName = 'blog-inline' }: { source: string; presetName?: string }) {
  return (
    <aside data-cta="inline" aria-label="Заявка" className="inline-cta">
      <LeadForm presetName={presetName} source={source} variant="inline" />
    </aside>
  );
}

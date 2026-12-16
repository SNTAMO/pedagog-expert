import { Container, Section, SectionHead } from '@/components/ui';

/**
 * compare — «чем вы лучше». Закрывает одноимённое возражение.
 *
 * ⚠️ Сравниваем с ОБЫЧНОЙ практикой рынка, а не с названными конкурентами.
 * Имя чужой компании в колонке «обычно» — это сравнительная реклама, за
 * которую отвечает владелец сайта, и почти всегда утверждение, которое он не
 * сможет доказать.
 *
 * Обе колонки должны быть проверяемыми фактами о процессе («смета до начала
 * работ» против «смета по ходу»), а не оценками («мы лучше»).
 */
export default function Compare({
  title = 'Чем отличаемся',
  lead,
  oursLabel = 'У нас',
  usualLabel = 'Обычно',
  rows = [],
}: {
  title?: string;
  lead?: string;
  oursLabel?: string;
  usualLabel?: string;
  rows?: { ours: string; usual: string }[];
}) {
  const list = rows.filter((r) => r && r.ours && r.usual);
  if (!list.length) return null;

  return (
    <Section tone="sunk">
      <Container>
        <SectionHead title={title} lead={lead} />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" className="text-accent">{oursLabel}</th>
                <th scope="col">{usualLabel}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.ours}>
                  <td className="font-medium">{r.ours}</td>
                  <td className="text-ink-soft">{r.usual}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Container>
    </Section>
  );
}

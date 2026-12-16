import { Container, Section, SectionHead } from '@/components/ui';

/**
 * team — люди. Закрывает вопрос «кто делает?».
 *
 * ⚠️ Фотографии здесь только настоящие. Сгенерированный человек в роли
 * сотрудника — прямой запрет: ему приписывают имя, стаж и ответственность,
 * которых не существует. Нет фото — остаётся рамка с подписью «фото», имя и
 * роль при этом настоящие.
 *
 * Стаж пишем цифрой и только если он есть. «Опытный мастер» ничего не
 * сообщает и проверке не поддаётся.
 */
export default function Team({
  title = 'Кто работает',
  lead,
  members = [],
}: {
  title?: string;
  lead?: string;
  members?: { name: string; role?: string; experience?: string; photo?: string }[];
}) {
  const list = members.filter((m) => m && m.name);
  if (!list.length) return null;

  const cols = list.length === 2 ? 'sm:grid-cols-2' : list.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4';
  const accent = list.length >= 4;

  return (
    <Section tone="sunk">
      <Container>
        <SectionHead title={title} lead={lead} />
        <ul className={`grid gap-x-7 gap-y-8 ${cols}`}>
          {list.map((m, i) => {
            const big = accent && i === 0;
            return (
              <li key={m.name} className={big ? 'lg:col-span-2 lg:flex lg:items-center lg:gap-6' : ''}>
                {m.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.photo}
                    alt={m.name}
                    loading="lazy"
                    className={`rounded-media object-cover ${big ? 'aspect-square w-full lg:w-44' : 'aspect-[3/4] w-full'}`}
                  />
                ) : (
                  <div
                    className={`flex items-center justify-center rounded-media border border-dashed border-rule-strong bg-surface text-[0.88rem] text-muted ${big ? 'aspect-square w-full lg:w-44' : 'aspect-[3/4] w-full'}`}
                  >
                    фото
                  </div>
                )}
                <div className={big ? 'mt-3 lg:mt-0' : 'mt-3'}>
                  <p className={`font-display font-semibold ${big ? 'text-[1.25rem]' : 'text-[1.02rem]'}`}>
                    {m.name}
                  </p>
                  {m.role ? <p className="mt-1 text-[0.93rem] text-ink-soft">{m.role}</p> : null}
                  {m.experience ? <p className="mt-1 text-[0.9rem] text-muted">{m.experience}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}

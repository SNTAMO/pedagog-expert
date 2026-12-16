import Link from 'next/link';
import { Container, Section } from '@/components/ui';
import { isSiteMode } from '@/lib/site';
import { getCategories } from '@/lib/posts';

/**
 * 404 с навигацией, а не с одним «страница не найдена». Человек попал сюда по
 * старой ссылке — ему нужно, куда идти дальше, иначе он уходит из сайта совсем.
 */
export default function NotFound() {
  const categories = getCategories().slice(0, 6);
  return (
    <Section>
      <Container width="text">
        <p className="font-display text-[0.85rem] uppercase tracking-[0.12em] text-muted">Ошибка 404</p>
        <h1 className="mt-3 text-[clamp(1.8rem,1.5rem+1.6vw,2.6rem)] font-semibold">
          Такой страницы нет
        </h1>
        <p className="mt-5 text-ink-soft">
          Возможно, адрес изменился или страницу удалили. Вот куда можно пойти отсюда.
        </p>

        <ul className="mt-8 divide-y divide-rule border-y border-rule">
          <li>
            <Link href="/" className="block py-4 hover:text-accent">Главная</Link>
          </li>
          <li>
            <Link href="/blog" className="block py-4 hover:text-accent">Блог — все материалы</Link>
          </li>
          {isSiteMode ? (
            <li>
              <Link href="/programmy" className="block py-4 hover:text-accent">Каталог программ</Link>
            </li>
          ) : null}
          <li>
            <Link href="/kontakty" className="block py-4 hover:text-accent">Контакты</Link>
          </li>
        </ul>

        {categories.length ? (
          <>
            <p className="mt-8 font-display text-[0.82rem] font-semibold uppercase tracking-[0.1em] text-muted">
              Рубрики блога
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/blog/kategoriya/${c.slug}`}
                    className="inline-flex min-h-11 items-center rounded-field border border-rule px-4 text-[0.94rem] hover:border-accent hover:text-accent"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </Container>
    </Section>
  );
}

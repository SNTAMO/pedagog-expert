import Link from 'next/link';

export type Crumb = { name: string; href: string };

/**
 * Крошки стоят везде, кроме главной. Разметку BreadcrumbList сюда НЕ кладём:
 * она собирается в общий @graph страницы (src/lib/seo.ts) — два разных
 * JSON-LD на одной странице парсер видит как два несвязанных куска.
 */
export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Хлебные крошки" className="text-[0.86rem] text-muted">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((it, i) => (
          <li key={it.href} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden className="text-rule-strong">/</span> : null}
            {i === items.length - 1 ? (
              <span aria-current="page" className="text-ink-soft">{it.name}</span>
            ) : (
              <Link href={it.href} className="underline decoration-rule underline-offset-4 hover:text-accent">
                {it.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

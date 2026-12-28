import { abs, isSiteMode, site } from '@/lib/site';
import { getAllPosts, getCategories, getPostsByCategory } from '@/lib/posts';
import { getAllServices, priceLabel } from '@/lib/services';


// Статья с будущим publishAt лежит в репозитории заранее (завод «выкладывает наперёд»,
// 1.27.0) и появляется в свой день без пересборки: страница перепроверяется раз в час.
export const revalidate = 3600;

/**
 * llms.txt — карта сайта для ИИ-движков (llmstxt.org): кто мы, что предлагаем
 * и какие материалы есть. Коротко; полные выжимки — в /llms-full.txt.
 *
 * Отдаётся статикой: содержимое меняется только вместе с контентом, а значит
 * пересобирается вместе с сайтом.
 */
export const dynamic = 'force-static';

export function GET() {
  const lines: string[] = [];
  lines.push(`# ${site.name}`);
  lines.push('');
  lines.push(`> ${site.tagline}`);
  lines.push('');

  lines.push('## Программы обучения','');
  for(const [path,name] of [['/programmy','Каталог программ'],['/povyshenie-kvalifikacii','Повышение квалификации'],['/perepodgotovka','Профессиональная переподготовка'],['/kontakty','Контакты']]){
    lines.push(`- [${name}](${abs(path)})`);
  }
  lines.push('');
  if (isSiteMode) {
    const services = getAllServices();
    if (services.length) {
      lines.push('## Услуги');
      lines.push('');
      for (const s of services) {
        lines.push(`- [${s.title}](${abs(`/uslugi/${s.slug}`)}): ${s.description} Цена: ${priceLabel(s)}.`);
      }
      lines.push('');
    }
  }

  for (const cat of getCategories()) {
    lines.push(`## ${cat.name}`);
    lines.push('');
    for (const p of getPostsByCategory(cat.slug)) {
      lines.push(`- [${p.title}](${abs(`/blog/${p.slug}`)}): ${p.description}`);
    }
    lines.push('');
  }

  if (!getAllPosts().length) {
    lines.push('## Материалы');
    lines.push('');
    lines.push('Статей пока нет.');
    lines.push('');
  }

  lines.push('## Полная версия');
  lines.push('');
  lines.push(`- [llms-full.txt](${abs('/llms-full.txt')}): выжимки всех материалов одним файлом`);
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}

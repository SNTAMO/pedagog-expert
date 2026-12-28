import {programs} from '@/lib/catalog';
import { abs, isSiteMode, site } from '@/lib/site';
import { getAllPosts } from '@/lib/posts';
import { getAllServices, priceLabel } from '@/lib/services';


// Статья с будущим publishAt лежит в репозитории заранее (завод «выкладывает наперёд»,
// 1.27.0) и появляется в свой день без пересборки: страница перепроверяется раз в час.
export const revalidate = 3600;

/**
 * llms-full.txt — выжимка материалов одним файлом.
 *
 * Не полные тексты: полотно на сотни тысяч знаков модель всё равно обрежет,
 * а короткую самодостаточную выжимку с адресом источника прочитает целиком.
 * Поэтому здесь описание, первый содержательный абзац и вопросы-ответы.
 */
export const dynamic = 'force-static';

/** Первый содержательный абзац: заголовки, таблицы и списки пропускаем. */
function firstParagraph(body: string): string {
  for (const block of body.split(/\n{2,}/)) {
    const t = block.trim();
    // «<» — маркеры слотов (<!-- inline-cta -->) и теги компонентов: не текст.
    if (!t || /^[#|\-><]/.test(t)) continue;
    return t.replace(/\s+/g, ' ').slice(0, 600);
  }
  return '';
}

export function GET() {
  const lines: string[] = [];
  lines.push(`# ${site.name} — выжимка материалов`);
  lines.push('');
  lines.push(site.tagline);
  lines.push('');

  lines.push('## Программы обучения','');
  for(const [path,name] of [['/programmy','Каталог программ'],['/povyshenie-kvalifikacii','Повышение квалификации'],['/perepodgotovka','Профессиональная переподготовка'],['/kontakty','Контакты']]){
    lines.push(`- [${name}](${abs(path)})`);
  }
  lines.push('');
  if (isSiteMode) {
    for (const s of getAllServices()) {
      lines.push(`## Услуга: ${s.h1}`);
      lines.push('');
      lines.push(`URL: ${abs(`/uslugi/${s.slug}`)}`);
      lines.push(`Цена: ${priceLabel(s)}${s.priceNote ? ` (${s.priceNote})` : ''}`);
      lines.push('');
      lines.push(s.description);
      lines.push('');
      for (const f of s.faq) lines.push(`**${f.q}** ${f.a}`);
      if (s.faq.length) lines.push('');
    }
  }

  for(const course of programs){
    lines.push(`## ${course.title}`, '', abs(`/programmy/${course.slug}`), course.description,'');
  }
  for (const p of getAllPosts()) {
    lines.push(`## ${p.h1}`);
    lines.push('');
    lines.push(`URL: ${abs(`/blog/${p.slug}`)}`);
    lines.push(`Раздел: ${p.category}`);
    lines.push(`Обновлено: ${p.updated || p.date}`);
    lines.push('');
    lines.push(p.description);
    const lede = firstParagraph(p.content);
    if (lede) {
      lines.push('');
      lines.push(lede);
    }
    lines.push('');
    for (const f of p.faq) lines.push(`**${f.q}** ${f.a}`);
    if (p.faq.length) lines.push('');
  }

  return new Response(lines.join('\n'), {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}

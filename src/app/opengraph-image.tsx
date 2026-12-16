import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { site } from '@/lib/site';
import { THEME_COLORS } from '@/lib/theme-colors';

/**
 * Картинка ссылки по умолчанию для всего сайта.
 *
 * Рисуется кодом, а не файлом: у нового сайта картинок ещё нет, а ссылка без
 * og:image в мессенджере и соцсети выглядит битой. Ставить сюда абстрактный
 * сток нельзя — он ничего не сообщает; поэтому здесь имя сайта и слоган
 * шрифтом в цветах выбранной темы.
 *
 * Шрифт не подгружается извне: сайт для Рунета, внешние CDN на сборке
 * недоступны. Используется локальный PT Sans (public/fonts, лицензия OFL рядом).
 *
 * Заменить на свою картинку просто: положите `opengraph-image.jpg` (1200×630)
 * в этот же каталог и удалите этот файл.
 */
export const runtime = 'nodejs';
export const alt = site.name;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpengraphImage() {
  const font = await readFile(path.join(process.cwd(), 'public/fonts/PTSans-Regular.ttf'));
  const c = THEME_COLORS[site.theme] ?? THEME_COLORS.teply;

  // Стили вынесены в константы, а не написаны инлайном: инлайновый объект в
  // JSX даёт пару фигурных скобок подряд, а по ней приёмка ищет незаполненные
  // плейсхолдеры. Пусть такая пара остаётся признаком только настоящей дыры.
  const canvas = {
    fontFamily: 'PT Sans',
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column' as const,
    justifyContent: 'space-between',
    background: c.bg,
    padding: '72px 80px',
  };
  const rule = { display: 'flex', width: 168, height: 10, background: c.accent };
  const stack = { display: 'flex', flexDirection: 'column' as const };
  const name = { fontSize: 76, color: c.ink, lineHeight: 1.05, letterSpacing: '-0.02em' };
  const tagline = { marginTop: 24, fontSize: 36, color: c.muted, lineHeight: 1.3 };
  const domain = { fontSize: 28, color: c.accent };

  return new ImageResponse(
    (
      <div style={canvas}>
        <div style={rule} />
        <div style={stack}>
          <div style={name}>{site.name}</div>
          <div style={tagline}>{site.tagline}</div>
        </div>
        <div style={domain}>{site.domain}</div>
      </div>
    ),
    { ...size, fonts: [{ name: 'PT Sans', data: font, weight: 400, style: 'normal' }] },
  );
}

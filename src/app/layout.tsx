import type { Metadata } from 'next';
import './globals.css';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ConsentScript from '@/components/ConsentScript';
import { allowIndex, baseUrl, homeTitle, site } from '@/lib/site';

/**
 * Корневая обёртка. Тема выбирается атрибутом data-theme из data/site.json —
 * все три набора токенов лежат в CSS, переключение не требует пересборки
 * стилей и не оставляет мёртвого кода в бандле.
 */
export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  // Шаблона `%s — Имя сайта` здесь намеренно нет: он не умеет считать длину и
  // раздувал title до 75–91 символа при норме 70. Имя сайта приписывает
  // pageTitle() на каждой странице — и только если после этого влезаем.
  title: homeTitle(),
  description: site.tagline,
  applicationName: site.name,
  // Тот же рычаг, что в robots.txt и в заголовке X-Robots-Tag: пока
  // ALLOW_INDEX не равен «1», сайт закрыт всеми тремя способами сразу.
  robots: allowIndex ? { index: true, follow: true } : { index: false, follow: false },
  verification: {
    yandex: process.env.YANDEX_VERIFICATION || undefined,
    google: process.env.GOOGLE_VERIFICATION || undefined,
  },
  openGraph: {
    type: 'website',
    locale: 'ru_RU',
    siteName: site.name,
    url: baseUrl,
    images: [{ url: '/images/hero-geometry-1440.webp', width: 1440, height: 960, alt: 'Учительница объясняет геометрию у меловой доски' }],
  },
  alternates: {
    canonical: '/',
    types: {
      'text/plain': [
        { url: '/llms.txt', title: 'llms.txt — карта сайта для ИИ' },
        { url: '/llms-full.txt', title: 'llms-full.txt — выжимка материалов' },
      ],
    },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" data-theme={site.theme}>
      <body className="flex min-h-dvh flex-col">
        <ConsentScript metrikaId={site.analytics.metrikaId} />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-field focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink"
        >
          К содержанию
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1} className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}

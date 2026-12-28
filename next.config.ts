import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import { loadRedirects } from './scripts/redirects.mjs';

/**
 * Публичный адрес сайта обязателен на сборке. Без него canonical, og:url,
 * sitemap и JSON-LD молча собираются с localhost и уезжают в прод — это
 * самая дорогая опечатка запуска, поэтому падаем сразу и по-русски.
 */
const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL?.trim();
if (!serverUrl) {
  throw new Error(
    'NEXT_PUBLIC_SERVER_URL не задана — нужен публичный адрес сайта '
    + '(например https://example.ru, без слэша на конце). Скопируй .env.example в .env.',
  );
}

/**
 * Один рычаг индексации на два механизма. robots.txt защищает от честного
 * робота, заголовок X-Robots-Tag — от нечестного и от прямых ссылок на
 * страницу: robots.txt запрещает обход, но не запрещает попадание в индекс.
 */
const allowIndex = process.env.ALLOW_INDEX === '1';

const vpsBuild = process.env.PEDAGOG_VPS_BUILD === '1';
const checkedOnRunner = vpsBuild && process.env.PEDAGOG_PRECHECKED === '1';

const nextConfig: NextConfig = {
  experimental: {
    webpackBuildWorker: vpsBuild,
    webpackMemoryOptimizations: vpsBuild,
    workerThreads: process.platform === 'win32',
    cpus: vpsBuild ? 1 : 2,
  },
  typescript: { ignoreBuildErrors: checkedOnRunner },
  eslint: { ignoreDuringBuilds: checkedOnRunner },
  distDir: process.env.SEO_BUILD_CHECK === '1' ? '.next-build' : '.next',
  output: process.env.PEDAGOG_VPS_BUILD === '1' ? undefined : 'standalone',
  devIndicators: false,
  outputFileTracingExcludes: {
    '**': [
      './.git/**', './.github/**', './.env', './.env.*', './.seo-scaffold.json', './PROJECT_RULES.md',
      './.next/cache/**', './.next-build/cache/**', './.pedagog-deploy/**',
      process.env.SEO_BUILD_CHECK === '1' ? './.next/**' : './.next-build/**',
    ],
  },
  // Корень трассировки — сам проект. Без этого Next при сборке ищет lock-файл
  // выше по дереву и может собрать standalone от чужого каталога: в докере
  // это оборачивается «Cannot find module» уже на запуске.
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  poweredByHeader: false,
  async rewrites() {
    return [{source:'/favicon.ico', destination:'/favicon.svg'}];
  },
  async redirects() {
    return loadRedirects();
  },
  async headers() {
    if (allowIndex) return [];
    return [
      {
        source: '/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
};

const staticExport: NextConfig = {
  ...nextConfig,
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  headers: undefined,
  redirects: undefined,
  rewrites: undefined,
};
export default process.env.PEDAGOG_SFTP_EXPORT === '1' ? staticExport : nextConfig;

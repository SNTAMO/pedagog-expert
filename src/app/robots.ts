import type { MetadataRoute } from 'next';
import { allowIndex, baseUrl } from '@/lib/site';

/**
 * Половина рычага индексации. Вторая половина — заголовок X-Robots-Tag из
 * next.config.ts: robots.txt запрещает обход, но НЕ запрещает попадание в
 * индекс по внешней ссылке. Обе половины включает одна переменная ALLOW_INDEX,
 * чтобы нельзя было открыть одну и забыть другую.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: allowIndex
      ? { userAgent: '*', allow: '/', disallow: ['/api/', '/spasibo'] }
      : { userAgent: '*', disallow: '/' },
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}

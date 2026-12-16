import type { ThemeName } from './site';

/**
 * Палитра тем в виде обычных значений.
 *
 * Дублирует три ключевых цвета из `src/styles/themes/*.css`. Дублирование
 * осознанное: картинку Open Graph рисует серверный рендерер (`next/og`), он
 * не видит CSS и не умеет разворачивать `var(--accent)`. Правишь токены в
 * теме — поправь и здесь, иначе обложка ссылки перестанет совпадать с сайтом.
 */
export const THEME_COLORS: Record<ThemeName, { bg: string; ink: string; accent: string; muted: string }> = {
  teply: { bg: '#faf6f0', ink: '#2b2320', accent: '#b4522e', muted: '#857468' },
  strogiy: { bg: '#f6f7f8', ink: '#16191d', accent: '#1d4ed8', muted: '#6b747e' },
  svezhiy: { bg: '#ffffff', ink: '#16241f', accent: '#0f7a63', muted: '#67807a' },
};

import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

/**
 * Правила Next.js плюс два исключения:
 *  · next-env.d.ts генерирует сам Next — его тройную ссылку чинить нельзя;
 *  · public/consent.js — сторонний файл на ES5, современные правила к нему
 *    неприменимы, и переписывать его под линтер незачем.
 */
const config = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  { ignores: ['.next/**', 'node_modules/**', 'public/consent.js', 'next-env.d.ts'] },
];

export default config;

#!/usr/bin/env node
/**
 * npm run check — то, что должно быть зелёным ДО коммита и до выкладки.
 *
 * Три проверки, все локальные и без единой внешней зависимости:
 *   1. У каждого .mdx разбирается фронтматтер и есть обязательные поля.
 *   2. В опубликованных страницах не осталось «{{плейсхолдеров}}»
 *      (в data/site.json они допустимы — там их и ищет приёмка).
 *   3. Сборка проходит (npm run build).
 *
 * Порядок неслучаен: контент проверяется первым, потому что сборка на нём
 * длинная, а ошибка во фронтматтере — самая частая и находится за секунду.
 * Приёмка по живому адресу — отдельный инструмент завода (engine/site_check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const problems = [];
const notes = [];

/** Минимальный разбор YAML-фронтматтера: нам нужны ключи верхнего уровня, не весь YAML. */
function frontmatter(raw, file) {
  // Windows: git с autocrlf и часть редакторов сохраняют файл с CRLF. Без нормализации
  // «---\r\n» не считался началом фронтматтера, а «.» в регулярках не ест «\r» —
  // каждая строка исправного файла уходила в «не разобрал».
  raw = raw.replace(/\r\n?/g, '\n');
  if (!raw.startsWith('---\n')) {
    problems.push(`${file}: файл не начинается с «---» — фронтматтера нет`);
    return null;
  }
  const end = raw.indexOf('\n---', 4);
  if (end < 0) {
    problems.push(`${file}: фронтматтер не закрыт строкой «---»`);
    return null;
  }
  const head = raw.slice(4, end);
  const data = {};
  let lastKey = null;
  for (const line of head.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    // Отступ у элемента списка необязателен: «tags:\n- a» — валидный YAML, и именно так
    // пишет списки yaml.safe_dump, которым контент-фабрика собирает фронтматтер.
    const item = line.match(/^\s*-\s+(.*)$/);
    if (item && lastKey) {
      if (!Array.isArray(data[lastKey])) data[lastKey] = [];
      data[lastKey].push(item[1].replace(/^["']|["']$/g, ''));
      continue;
    }
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) {
      if (/^\s/.test(line)) continue; // вложенная структура — нам её разбирать не нужно
      problems.push(`${file}: строку «${line.trim()}» не разобрал как «ключ: значение»`);
      continue;
    }
    lastKey = kv[1];
    const value = kv[2].trim();
    data[lastKey] = value === '' ? [] : value.replace(/^["']|["']$/g, '');
  }
  return { data, body: raw.slice(end + 4) };
}

function scan(dir, required, kind) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return;
  const files = fs.readdirSync(full).filter((f) => f.endsWith('.mdx') || f.endsWith('.md'));
  if (!files.length) notes.push(`${dir}: файлов нет`);
  for (const f of files) {
    const rel = path.join(dir, f);
    const raw = fs.readFileSync(path.join(full, f), 'utf8');
    const parsed = frontmatter(raw, rel);
    if (!parsed) continue;
    for (const key of required) {
      const v = parsed.data[key];
      if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0 && key === 'title')) {
        problems.push(`${rel}: во фронтматтере нет поля «${key}»`);
      }
    }
    const draft = String(parsed.data.draft || '').toLowerCase() === 'true';
    const future = parsed.data.publishAt && String(parsed.data.publishAt).slice(0, 10)
      > new Date().toISOString().slice(0, 10);
    if (draft || future) {
      notes.push(`${rel}: ${draft ? 'черновик' : 'отложена до ' + parsed.data.publishAt} — на сайт не пойдёт`);
      continue;
    }
    if (raw.includes('{{')) {
      problems.push(`${rel}: остался «{{плейсхолдер}}», а страница опубликована — заполни или поставь draft: true (${kind})`);
    }
  }
}

scan('content/blog', ['title', 'date', 'description'], 'статья');
scan('content/uslugi', ['title', 'description'], 'услуга');
scan('content/pages', ['title', 'description'], 'страница');

// site.json — плейсхолдеры тут допустимы, но про них надо сказать вслух.
const sitePath = path.join(ROOT, 'data', 'site.json');
if (fs.existsSync(sitePath)) {
  const raw = fs.readFileSync(sitePath, 'utf8');
  try {
    JSON.parse(raw);
  } catch (e) {
    problems.push(`data/site.json: не разбирается как JSON — ${e.message}`);
  }
  const left = (raw.match(/\{\{[^}]+\}\}/g) || []).length;
  if (left) notes.push(`data/site.json: незаполненных реквизитов — ${left}. Перед выкладкой заполни все.`);
}

for (const n of notes) console.log(`  · ${n}`);

if (problems.length) {
  console.error('\n✗ Проверка контента не прошла:');
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log('✓ Контент в порядке, собираю…\n');

// На Windows npm — это npm.cmd, и без shell Node его не запускает: сборка не стартовала
// вовсе, а скрипт рапортовал «сборка не прошла». Команду даём строкой — аргументы
// массивом вместе с shell: true Node помечает устаревшими.
const build = process.platform === 'win32'
  ? spawnSync('npm run build', { stdio: 'inherit', cwd: ROOT, shell: true })
  : spawnSync('npm', ['run', 'build'], { stdio: 'inherit', cwd: ROOT });
if (build.error) {
  console.error(`\n✗ Не удалось запустить npm (${build.error.code || build.error.message}) — сборка не начиналась.`);
  process.exit(1);
}
if (build.status !== 0) {
  console.error('\n✗ Сборка не прошла — смотри вывод выше.');
  process.exit(build.status || 1);
}
console.log('\n✓ npm run check прошёл целиком.');

/**
 * data/redirects.csv → массив для next.config.ts redirects().
 *
 * Зачем валидация, а не просто чтение файла: карта переездов со старого сайта
 * набирается руками и почти всегда приезжает с двумя болезнями — цепочками
 * (A→B, B→C: поисковик теряет вес на каждом прыжке) и циклами (A→B, B→A:
 * браузер отдаёт ERR_TOO_MANY_REDIRECTS, а сайт выглядит «лежащим»).
 * Обе ловятся здесь, на сборке, а не через месяц по жалобе.
 *
 * Формат строки: from,to,code,reason
 *   from   — путь со слэша, без домена
 *   to     — путь со слэша либо полный адрес (http…)
 *   code   — 301 (по умолчанию) или 302
 *   reason — для человека, в конфиг не идёт
 * Строки, начинающиеся с #, и пустые — комментарии.
 */
import fs from 'node:fs';
import path from 'node:path';

const CSV = path.join(process.cwd(), 'data', 'redirects.csv');

function fail(message) {
  throw new Error(`data/redirects.csv: ${message}`);
}

/** Разбор одной строки. Кавычки не поддерживаем намеренно: в путях их не бывает. */
function parseLine(line, lineNo) {
  const parts = line.split(',').map((s) => s.trim());
  const [from, to, rawCode] = parts;
  if (!from || !to) fail(`строка ${lineNo}: нужны минимум from и to`);
  if (!from.startsWith('/')) fail(`строка ${lineNo}: from «${from}» должен начинаться со слэша`);
  if (!to.startsWith('/') && !/^https?:\/\//.test(to)) {
    fail(`строка ${lineNo}: to «${to}» должен быть путём со слэша или полным адресом`);
  }
  if (from === to) fail(`строка ${lineNo}: «${from}» ведёт сам на себя`);
  const code = rawCode ? Number(rawCode) : 301;
  if (code !== 301 && code !== 302) fail(`строка ${lineNo}: code «${rawCode}» — можно 301 или 302`);
  return { source: from, destination: to, permanent: code === 301, lineNo };
}

export function loadRedirects() {
  if (!fs.existsSync(CSV)) return [];

  const rows = fs
    .readFileSync(CSV, 'utf8')
    .split('\n')
    .map((l, i) => ({ line: l.trim(), lineNo: i + 1 }))
    .filter(({ line }) => line && !line.startsWith('#'))
    .filter(({ line }) => line.toLowerCase() !== 'from,to,code,reason')
    .map(({ line, lineNo }) => parseLine(line, lineNo));

  const bySource = new Map();
  for (const r of rows) {
    if (bySource.has(r.source)) {
      fail(`«${r.source}» указан дважды (строки ${bySource.get(r.source).lineNo} и ${r.lineNo})`);
    }
    bySource.set(r.source, r);
  }

  // Цепочки и циклы. Идём по каждому старту вперёд, пока цель тоже кому-то источник.
  for (const start of bySource.keys()) {
    const seen = [start];
    let cur = bySource.get(start).destination;
    while (bySource.has(cur)) {
      if (seen.includes(cur)) {
        fail(`цикл переездов: ${[...seen, cur].join(' → ')}`);
      }
      seen.push(cur);
      if (seen.length > 10) fail(`слишком длинная цепочка от «${start}» — распрями её`);
      cur = bySource.get(cur).destination;
    }
    if (seen.length > 1) {
      fail(
        `цепочка переездов ${seen.join(' → ')} → ${cur}. `
        + `Поставь конечный адрес сразу: ${seen[0]} → ${cur}`,
      );
    }
  }

  return rows.map(({ source, destination, permanent }) => ({ source, destination, permanent }));
}

export default loadRedirects;

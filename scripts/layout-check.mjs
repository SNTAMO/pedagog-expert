#!/usr/bin/env node
/**
 * Вёрстка статей на ЖИВОМ сайте после выпуска: таблицы, ленты, обрезка, вылеты за колонку.
 *
 *   node scripts/layout-check.mjs <url>… [--report отчёт.html] [--caption подпись.txt]
 *   node scripts/layout-check.mjs --all [--report …]      # все статьи блога из sitemap.xml
 *
 * --all: адрес сайта — SITE_URL или NEXT_PUBLIC_SERVER_URL из .env, раздел статей — BLOG_PREFIX
 * (по умолчанию /blog/). --allow-ribbon '<css>' — блоки, которые листаются вбок намеренно
 * (карусель товаров, галерея): лентой не считаются; по умолчанию .products-rail.
 * Браузер — системный Chrome через playwright-core (devDependencies); нет Chrome — код выхода 2.
 *
 * --caption — короткая сводка для подписи к отчёту в Telegram (≤ 800 символов; режем здесь,
 * а не в bash: cut и ${x:0:N} под launchd без UTF-8-локали режут байты и ломают кириллицу).
 *
 * Зачем. 06.10.2026 на сайте завода таблица на 6 колонок была шире колонки и молча обрезалась
 * справа — заметил владелец, а не мы. Сборка зелёная, markdown таблицы целый: поломка видна
 * только в отрисованной странице на конкретной ширине. Поэтому меряем браузером на
 * 1440 / 1024 / 390 / 360 — после выпуска статей и после любой правки шаблона по всем статьям.
 * Первый же прогон по 50 статьям поймал регрессию свежей правки CSS в 11 из них.
 *
 * Поломки (методичка сайтов: 05 §7, 08-грабли 29.09 и 06.10):
 *   страница      — документ шире окна, страница едет вбок;
 *   обрезано      — таблица или код шире предка с overflow: hidden|clip;
 *   лента         — блок тела статьи листается вбок (overflow-x: auto|scroll, содержимое шире);
 *   торчит        — элемент тела статьи вылез за колонку статьи;
 *   разрыв        — слово в ячейке таблицы разорвано посреди без дефиса;
 *   без подписи   — таблица разложена карточками, а у ячейки нет подписи столбца (data-label);
 *   сырая таблица — в тексте видна разметка markdown-таблицы: таблица не разобралась.
 * Колонка статьи — .article-col; нет её — из всех <article> и <main> тот, где больше всего текста
 * (внутри него — вложенный, если в том почти весь текст); текст — .prose внутри колонки. «Лента» и
 * «торчит» — по колонке; «обрезано», «разрыв» и «без подписи» — по ВСЕМ таблицам и блокам кода
 * страницы вне header/footer/nav: на коммерческой странице ironex.tech 07.10.2026 первым <article>
 * была карточка услуги, и прайс-таблицы ниже неё молча не проверялись («чисто» было ложным).
 *
 * Счётчики и колл-трекинг (Метрика, GA, Callibri и т. п.) не грузим — запросы к ним обрываются.
 * Каждая ширина — новый чистый браузер, то есть новый «посетитель»: 06–07.10.2026 прогоны по
 * detalmet.ru и его локальной копии дали Метрике +2500 визитов за двое суток (1700 в день вместо
 * 440), то же — на трёх сайтах заказчиков. На вёрстку счётчики не влияют.
 *
 * Отчёт (--report) — один HTML со снимками сломанных мест (data:): его и шлют владельцу файлом.
 * Код выхода: 0 — чисто, 1 — есть поломки, 2 — страница не открылась или нет браузера.
 */
import fs from 'node:fs';

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  console.error('Нет playwright-core: npm i -D playwright-core (браузер берётся системный — Chrome)');
  process.exit(2);
}

const WIDTHS = [1440, 1024, 390, 360];
// счётчики и колл-трекинг: проверка не должна становиться визитом в статистике сайта (см. шапку)
const TRACKERS = /(^|\.)(mc\.yandex\.[a-z.]+|mc\.webvisor\.(org|com)|google-analytics\.com|analytics\.google\.com|googletagmanager\.com|top-fwz1\.mail\.ru|callibri\.ru|roistat\.com|jivosite\.com|jivo\.ru|calltouch\.ru|comagic\.ru|uiscom\.ru)$/;
const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : '');
const reportAt = opt('--report');
const captionAt = opt('--caption');
const RIBBONS = opt('--allow-ribbon') || '.products-rail';
let urls = args.filter((a, i) => /^https?:\/\//.test(a) && !['--report', '--caption', '--allow-ribbon'].includes(args[i - 1]));

if (args.includes('--all')) {
  let site = process.env.SITE_URL || '';
  if (!site && fs.existsSync('.env')) site = (fs.readFileSync('.env', 'utf8').match(/^NEXT_PUBLIC_SERVER_URL=(.+)$/m) || [])[1] || '';
  site = site.trim().replace(/^["']|["']$/g, '').replace(/\/$/, '');
  const prefix = '/' + (process.env.BLOG_PREFIX || 'blog').replace(/^\/|\/$/g, '') + '/';
  const xml = await fetch(`${site}/sitemap.xml`).then((r) => r.text()).catch(() => '');
  // статья — ровно один сегмент после раздела: /blog/<slug>/, без рубрик, страниц и самого раздела
  // sitemap отдаёт канонические адреса прода — переносим на SITE_URL, иначе «проверка локальной
  // сборки» молча ходит на прод (stat-psihologom 06.10.2026: 55 «поломок» старой вёрстки прода)
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
    const u = new URL(m[1].trim());
    return site ? site + u.pathname + u.search : u.href;
  }).filter((u) => {
    const path = new URL(u).pathname;
    if (!path.startsWith(prefix)) return false;
    const rest = path.slice(prefix.length).replace(/\/$/, '');
    return rest && !rest.includes('/');
  });
  if (!urls.length) console.error(`В ${site}/sitemap.xml нет статей под ${prefix} (адрес сайта — SITE_URL, раздел — BLOG_PREFIX)`);
}
if (!urls.length) {
  console.error('Нужны адреса статей или --all');
  process.exit(2);
}

// Выполняется в странице. Каждому сломанному месту — data-lc, чтобы снять его снимком.
function inspect(RIBBONS) {
  const W = document.documentElement.clientWidth;
  const textLen = (el) => (el.innerText || '').trim().length;
  const pickCol = () => {
    const own = document.querySelector('.article-col');
    if (own) return own;
    const cands = [...document.querySelectorAll('article, main')];
    if (!cands.length) return document.body;
    let col = cands.reduce((a, b) => (textLen(b) > textLen(a) ? b : a));
    // <main> с одной статьёй внутри: колонка — сама статья (её край точнее), как было раньше
    for (;;) {
      const inner = cands.filter((c) => c !== col && col.contains(c) && textLen(c) >= 0.8 * textLen(col));
      if (!inner.length) return col;
      col = inner.reduce((a, b) => (textLen(b) > textLen(a) ? b : a));
    }
  };
  const col = pickCol();
  const body = col.querySelector('.prose') || col;
  // таблицы и код — по всей странице, кроме шапки, подвала и меню
  const pageWide = (sel) => [...document.querySelectorAll(sel)].filter((el) => !el.closest('header, footer, nav'));
  const colRight = col.getBoundingClientRect().right;
  const issues = [];
  let seq = 0;
  const mark = (el) => {
    if (!el) return null;
    if (!el.dataset.lc) el.dataset.lc = String(++seq);
    return el.dataset.lc;
  };
  const name = (el) => {
    const t = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    return el.tagName.toLowerCase() + (t ? ` «${t}»` : '');
  };
  const add = (вид, el, подробно, shotEl) => issues.push({ вид, что: el ? name(el) : 'страница', подробно, снимок: mark(shotEl || el) });
  const holder = (t) => t.closest('.table-scroll') || t;
  const scrolls = (cs) => /auto|scroll/.test(cs.overflowX);
  const cuts = (cs) => /hidden|clip/.test(cs.overflowX);

  const over = document.documentElement.scrollWidth - W;
  if (over > 0) add('страница', null, `шире окна на ${over} px`);

  for (const el of body.querySelectorAll('*')) {
    if (el.closest(RIBBONS)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (scrolls(cs) && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
      add('лента', el, `видно ${el.clientWidth} из ${el.scrollWidth} px`);
    }
    const r = el.getBoundingClientRect();
    if (!r.width || r.right <= colRight + 1) continue;
    // декор (aria-hidden: клякса, подложка) может заходить за колонку; страницу вбок он не двигает —
    // это ловит проверка «страница», а здесь он был бы ежедневным шумом (aritz 06.10.2026)
    if (el.closest('[aria-hidden="true"]')) continue;
    // печатаем самый внешний вылет; вылет внутри ленты или обрезки — их собственная поломка
    if (el.parentElement.getBoundingClientRect().right > colRight + 1) continue;
    let inside = false;
    for (let p = el.parentElement; p && p !== col; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (scrolls(ps) || cuts(ps)) { inside = true; break; }
    }
    if (!inside) add('торчит', el, `за колонку статьи на ${Math.round(r.right - colRight)} px`);
  }

  for (const el of pageWide('table, pre')) {
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (!cuts(ps)) continue;
      const edge = p.getBoundingClientRect().right - parseFloat(ps.borderRightWidth);
      if (r.right > edge + 1) add('обрезано', el, `скрыто ${Math.round(r.right - edge)} px справа`, el.tagName === 'TABLE' ? holder(el) : el);
      break;
    }
  }

  pageWide('table').forEach((t, i) => {
    const what = `таблица ${i + 1} «${(t.rows[0]?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50)}»`;
    const cards = getComputedStyle(t).display !== 'table';
    if (cards) {
      const miss = [...t.querySelectorAll('tbody td:not(:first-child)')].filter((td) => !(td.dataset.label || '').trim()).length;
      if (miss) issues.push({ вид: 'без подписи', что: what, подробно: `в карточках ${miss} ячеек без подписи столбца`, снимок: mark(holder(t)) });
    }
    // Слово на двух строках. Если ячейке разрешён перенос по слогам (hyphens: auto) и слово не
    // короче hyphenate-limit-chars — это перенос с дефисом; иначе — разрыв посреди слова.
    const broken = new Set();
    for (const cell of t.querySelectorAll('th, td')) {
      const cs = getComputedStyle(cell);
      const minHyph = cs.hyphens === 'auto' ? (parseInt(cs.hyphenateLimitChars, 10) || 5) : Infinity;
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        for (const m of n.data.matchAll(/[^\s\-‐–—/]+/g)) {
          // браузер переносит по слогам всё слово целиком, с частями через дефис:
          // «психо-|лога-консультанта» — не разрыв (stat-psihologom 06.10.2026)
          const whole = (n.data.slice(0, m.index).match(/\S*$/)[0] + n.data.slice(m.index).match(/^\S*/)[0]);  // с запятой и точкой: Chrome считает длину слова вместе с ними («жидко-|стью,» — 10 знаков)
          if (whole.length >= minHyph) continue;
          const range = document.createRange();
          range.setStart(n, m.index);
          range.setEnd(n, m.index + m[0].length);
          const lines = new Set([...range.getClientRects()].filter((x) => x.width).map((x) => Math.round(x.top)));
          if (lines.size > 1) broken.add(m[0]);
        }
      }
    }
    if (broken.size) issues.push({ вид: 'разрыв', что: what, подробно: `слово посреди без дефиса: ${[...broken].slice(0, 6).join(', ')}`, снимок: mark(holder(t)) });
  });

  for (const el of body.querySelectorAll('p, li')) {
    const text = el.textContent || '';
    if (/\|\s*:?-{3,}:?\s*\|/.test(text) || /^\s*\|[^|\n]+\|[^|\n]+\|/m.test(text)) {
      add('сырая таблица', el, 'разметка таблицы видна текстом — markdown не разобрался');
    }
  }
  return { W, issues };
}

let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
} catch (e) {
  console.error(`Браузер не запустился: ${e.message.split('\n')[0]}`);
  process.exit(2);
}

let failedOpen = 0;
async function checkUrl(url) {
  const entry = { url, title: '', widths: [] };
  for (const width of WIDTHS) {
    const mobile = width < 768;
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
    await ctx.route((u) => TRACKERS.test(u.hostname), (route) => route.abort());
    const page = await ctx.newPage();
    try {
      const resp = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
      if (!resp || resp.status() !== 200) throw new Error(`HTTP ${resp ? resp.status() : '—'}`);
      await page.waitForTimeout(1500);
      entry.title ||= await page.title();
      const { issues } = await page.evaluate(inspect, RIBBONS);
      if (issues.length) {
        // плавающее (плашка cookie, чат, «наверх») прячем — на снимке нужна сама поломка
        await page.evaluate(() => {
          for (const e of document.querySelectorAll('body *')) {
            if (getComputedStyle(e).position === 'fixed') e.style.setProperty('visibility', 'hidden', 'important');
          }
        });
        const shots = {};
        for (const it of issues) {
          if (!it.снимок || shots[it.снимок]) continue;
          const loc = page.locator(`[data-lc="${it.снимок}"]`);
          await loc.scrollIntoViewIfNeeded().catch(() => {});
          const box = await loc.boundingBox().catch(() => null);
          if (!box) continue;
          const x = Math.max(0, box.x - 16);
          const buf = await page.screenshot({
            type: 'jpeg', quality: 70,
            clip: { x, y: Math.max(0, box.y - 16), width: Math.min(width - x, box.width + 32), height: Math.min(box.height + 32, 1400) },
          }).catch(() => null);
          if (buf) shots[it.снимок] = buf.toString('base64');
        }
        entry.widths.push({ width, issues, shots });
      }
    } catch (e) {
      failedOpen++;
      entry.widths.push({ width, issues: [{ вид: 'не открылась', что: 'страница', подробно: e.message.split('\n')[0] }], shots: {} });
    }
    await ctx.close();
  }
  return entry;
}

// Три статьи разом: ширины одной статьи — по очереди, иначе обход всех статей идёт 15+ минут.
const results = new Array(urls.length);
let next = 0;
await Promise.all(Array.from({ length: Math.min(3, urls.length) }, async () => {
  while (next < urls.length) {
    const i = next++;
    results[i] = await checkUrl(urls[i]);
  }
}));
await browser.close();

const broken = results.filter((r) => r.widths.length);
for (const r of broken) {
  console.log(`✗ ${r.url}`);
  for (const w of r.widths) for (const it of w.issues) console.log(`   ${w.width}: ${it.вид} — ${it.что}: ${it.подробно}`);
}
console.log(broken.length ? `Вёрстка: поломки в ${broken.length} из ${results.length} статей` : `Вёрстка: ${results.length} статей, поломок нет`);

if (captionAt) {
  const lines = [broken.length ? `поломки в ${broken.length} из ${results.length} статей` : `${results.length} статей, поломок нет`];
  for (const r of broken) {
    lines.push(decodeURIComponent(new URL(r.url).pathname));
    for (const w of r.widths) for (const it of w.issues) lines.push(`  ${w.width}: ${it.вид} — ${it.подробно}`.slice(0, 100));
  }
  let text = '';
  for (const l of lines) {
    if ((text + l).length > 780) { text += '…'; break; }
    text += l + '\n';
  }
  fs.writeFileSync(captionAt, text.trimEnd());
}

if (reportAt && broken.length) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const blocks = broken.map((r) => {
    const rows = r.widths.map((w) => {
      const list = w.issues.map((it) => `<li><b>${esc(it.вид)}</b> — ${esc(it.что)}: ${esc(it.подробно)}</li>`).join('');
      const imgs = Object.values(w.shots).map((b) => `<img src="data:image/jpeg;base64,${b}" alt="">`).join('');
      return `<h3>${w.width} px</h3><ul>${list}</ul>${imgs}`;
    }).join('');
    return `<section><h2><a href="${esc(r.url)}">${esc(r.title || r.url)}</a></h2>${rows}</section>`;
  }).join('');
  fs.writeFileSync(reportAt, `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Вёрстка статей — ${new Date().toISOString().slice(0, 10)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:16px;max-width:1500px;color:#1a1a1a}h2{font-size:18px;margin:28px 0 4px}h3{font-size:15px;margin:14px 0 4px;color:#555}
img{display:block;max-width:100%;border:1px solid #ddd;margin:8px 0}li{margin:2px 0}</style>
<h1>Вёрстка статей: поломки в ${broken.length} из ${results.length}</h1>
<p>Ширины ${WIDTHS.join(' / ')}. Что считается поломкой — шапка scripts/layout-check.mjs сайта.</p>${blocks}</html>`);
  console.log(`Отчёт: ${reportAt}`);
}
process.exit(failedOpen ? 2 : broken.length ? 1 : 0);

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, devices } from 'playwright-core';

const base = 'https://pedagog-expert.ru';
const revision = process.env.EXPECTED_REVISION;
const out = 'footer-evidence';
const caption = 'Дополнительное профессиональное образование для педагогов';
assert.equal(process.env.GITHUB_ACTIONS, 'true');
assert.equal(process.env.GITHUB_REPOSITORY, 'SNTAMO/pedagog-expert');
assert.match(revision, /^[0-9a-f]{40}$/);
fs.mkdirSync(out, { recursive: true });
const report = { revision, started: new Date().toISOString(), checks: [] };

async function verifyRevision() {
  const response = await fetch(base + '/deployment-revision.txt', {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(25000)
  });
  assert.equal(response.status, 200);
  assert.equal((await response.text()).trim(), revision);
}

async function checkPage(ctx, url, name, width, height) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  try {
    console.log('Opening', width, url);
    const response = await page.goto(url, { waitUntil: 'commit', timeout: 40000 });
    assert.equal(response.status(), 200);
    assert.equal(response.url(), url);
    const header = response.headers()['x-robots-tag'];
    assert.match(header || '', /\bnoindex\b/i);
    await page.waitForFunction(() => {
      const bottom = document.querySelector('footer .ped-footer-bottom');
      return bottom && getComputedStyle(bottom).flexDirection === 'column' && bottom.clientHeight > 0;
    }, undefined, { timeout: 40000 });
    console.log('Mobile footer stylesheet applied', width, url);

    const result = await page.evaluate(() => {
      const footer = document.querySelector('footer');
      footer.scrollIntoView({ block: 'end', behavior: 'instant' });
      const paragraphs = [...footer.querySelectorAll('.ped-footer-bottom > p')];
      const box = paragraphs.at(-1).getBoundingClientRect();
      return {
        count: document.querySelectorAll('footer').length,
        footer: footer.innerText,
        text: footer.textContent,
        paragraphs: paragraphs.map(p => p.innerText.trim()),
        visible: box.height > 0 && box.top >= 0 && box.bottom <= innerHeight + 1,
        fits: document.documentElement.scrollWidth <= innerWidth,
        meta: document.querySelector('meta[name="robots"]')?.content
      };
    });
    assert.equal(result.count, 1);
    assert.doesNotMatch(result.text, /фотоиллюстрации|заявки\s+не\s+отправляются|локальный\s+просмотр/iu);
    assert.deepEqual(result.paragraphs, [caption]);
    assert.equal(result.visible, true);
    assert.equal(result.fits, true);
    assert.match(result.meta || '', /\bnoindex\b/i);
    console.log('Footer and robots verified', width, url);
    if (width === 390) {
      await page.screenshot({ path: out + '/' + name + '-390.png', timeout: 25000 });
    }
    report.checks.push({ width, height, url, status: response.status(), footer: result.footer, header, meta: result.meta });
  } finally {
    await page.close({ runBeforeUnload: false });
  }
}

await verifyRevision();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
try {
  for (const [width, height] of [[360, 800], [390, 844]]) {
    const ctx = await browser.newContext({
      ...devices['Pixel 7'], viewport: { width, height }, deviceScaleFactor: 1,
      locale: 'ru-RU', reducedMotion: 'reduce', serviceWorkers: 'block'
    });
    await ctx.route('**/*', route => {
      const r = route.request();
      return new URL(r.url()).origin === base && ['GET', 'HEAD'].includes(r.method()) ? route.continue() : route.abort();
    });
    for (const [name, path] of [['home', '/'], ['catalog', '/programmy'], ['program', '/programmy/pk-uchitel-matematiki']]) {
      await checkPage(ctx, base + path, name, width, height);
      fs.writeFileSync(out + '/results.json', JSON.stringify(report, null, 2));
    }
    await ctx.close();
  }
  await verifyRevision();
  report.finished = new Date().toISOString();
} finally {
  fs.writeFileSync(out + '/results.json', JSON.stringify(report, null, 2));
  await browser.close();
}

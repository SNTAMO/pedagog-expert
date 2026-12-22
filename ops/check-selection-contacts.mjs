import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, devices } from 'playwright-core';

const origin = 'https://pedagog-expert.ru';
const revision = process.env.EXPECTED_REVISION;
assert.equal(process.env.GITHUB_REPOSITORY, 'SNTAMO/pedagog-expert');
assert.match(revision, /^[0-9a-f]{40}$/);
const out = 'mobile-contact-evidence';
fs.mkdirSync(out, { recursive: true });
const report = { revision, checks: [] };
const program = '/programmy/pk-uchitel-matematiki';
const pages = ['/', '/programmy', program, '/povyshenie-kvalifikacii', '/perepodgotovka', '/blog'];
const names = ['home', 'catalog', 'program'];
async function checkRevision() {
  const res = await fetch(origin + '/deployment-revision.txt', { cache: 'no-store', signal: AbortSignal.timeout(30000) });
  assert.equal(res.status, 200);
  assert.equal((await res.text()).trim(), revision);
}

await checkRevision();
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
try {
  for (const [width, height] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width, height }, deviceScaleFactor: 1, locale: 'ru-RU', reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.route('**/*', route => {
      const req = route.request();
      return (new URL(req.url()).origin === origin && ['GET', 'HEAD'].includes(req.method())) ? route.continue() : route.abort();
    });
    for (const [i, path] of (width === 390 ? pages : pages.slice(0, 3)).entries()) {
      const page = await ctx.newPage();
      page.setDefaultTimeout(35000);
      console.log(width, path);
      const url = origin + path;
      const res = await page.goto(url, {waitUntil:'commit', timeout:50000});
      assert.equal(res.status(), 200);
      assert.equal(res.url(), url);
      const header = res.headers()['x-robots-tag'] || '';
      assert.match(header, /\bnoindex\b/i);
      const group = page.locator('.ped-contact-methods').first();
      await group.waitFor({ state: 'visible' });
      await page.waitForFunction(() => {
        const links = document.querySelector('.ped-contact-methods')?.querySelectorAll('a');
        return links?.length === 2 && links[1].offsetTop > links[0].offsetTop && links[0].offsetHeight >= 44;
      });
      await group.evaluate(el => el.parentElement.scrollIntoView({block:'center',behavior:'instant'}));
      const meta = await page.locator('meta[name="robots"]').first().getAttribute('content');
      assert.match(meta, /\bnoindex\b/i);
      assert.equal(await page.locator('form.ped-form').count(), 0);
      const tel = group.getByRole('link', {name:/Позвонить/});
      const mail = group.getByRole('link', {name:/Написать на почту/});
      const phone = await tel.getAttribute('href');
      assert.equal(phone, 'tel:+74991112878');
      const email = new URL(await mail.getAttribute('href'));
      const subject = email.searchParams.get('subject');
      assert.equal(email.protocol,'mailto:');
      assert.equal(email.pathname,'info@pedagog-expert.ru');
      assert.equal(subject,path === program ? 'Вопрос о программе «Учитель математики»' : 'Помощь с выбором программы');
      const [a,b,g] = await Promise.all([tel.boundingBox(),mail.boundingBox(),group.boundingBox()]);
      assert.ok(a && b && g && a.y+a.height<=b.y+1 && b.height>=44 && Math.abs(g.width-a.width)<1 && Math.abs(g.width-b.width)<1);
      if (width===390 && i<3) await page.screenshot({path:out+'/'+names[i]+'-390.png',timeout:30000});
      report.checks.push({url,width,height,phone,email:email.pathname,subject,header,meta});
      await page.close();
    }
    await ctx.close();
  }
  await checkRevision();
  report.finished = new Date().toISOString();
} finally {
  fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));
  await browser.close();
}

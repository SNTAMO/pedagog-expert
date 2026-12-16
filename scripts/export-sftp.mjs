import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadRedirects } from './redirects.mjs';

const site = process.cwd();
const [output, manifestDir = '.next'] = process.argv.slice(2);
if (!output || !path.isAbsolute(output) || fs.existsSync(output)) {
  throw new Error('Supply a new absolute staging directory.');
}
const manifest = JSON.parse(fs.readFileSync(path.join(site, manifestDir, 'prerender-manifest.json'), 'utf8'));
const published = new Set(Object.values(manifest.routes).map(route => route.srcRoute));
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
fs.mkdirSync(output);
for (const file of files) {
  if (!/^(src\/|data\/|content\/|public\/|scripts\/redirects\.mjs$|next\.config\.ts$|package(-lock)?\.json$|postcss\.config\.mjs$|tsconfig\.json$|eslint\.config\.mjs$)/.test(file)) continue;
  // The local preview is private. The application form is disabled and has no static endpoint.
  if (/^src\/app\/(preview|api)\//.test(file)) continue;
  const page = file.match(/^src\/app(\/.*)\/page\.tsx$/);
  if (page && page[1].includes('[') && !published.has(page[1])) continue;
  const dest = path.join(output, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (['src/app/robots.ts','src/app/sitemap.ts','src/app/opengraph-image.tsx'].includes(file)) {
    fs.writeFileSync(dest, fs.readFileSync(file, 'utf8')+"\nexport const dynamic = 'force-static';\n");
  } else if (page && page[1].includes('[')) {
    const source = fs.readFileSync(file, 'utf8').replace(/(export const dynamicParams\s*=\s*)true\b/, '$1false');
    fs.writeFileSync(dest, source);
  } else {
    fs.copyFileSync(file, dest);
  }
}
fs.symlinkSync(path.join(site, 'node_modules'), path.join(output, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
const revision = execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
fs.writeFileSync(path.join(output, 'public/deployment-revision.txt'), revision+'\n');
const build = spawnSync(process.execPath, [path.join(site, 'node_modules/next/dist/bin/next'), 'build'], {
  cwd: output, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production', SEO_BUILD_CHECK: '0', PEDAGOG_SFTP_EXPORT: '1',
    NEXT_PUBLIC_SERVER_URL: 'https://pedagog-expert.ru', ALLOW_INDEX:'0', NEXT_TELEMETRY_DISABLED:'1' },
});
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);
const out = path.join(output, 'out');
for (const route of Object.keys(manifest.routes)) {
  if (route === '/_not-found') continue;
  const relative = route.slice(1);
  const html = path.join(out, relative, 'index.html');
  if (fs.statSync(html, {throwIfNoEntry:false})?.isFile()) {
    if (!/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(fs.readFileSync(html, 'utf8'))) throw Error('Missing noindex on '+route);
  } else if (!fs.statSync(path.join(out, relative), {throwIfNoEntry:false})?.isFile()) {
    throw Error('Missing exported route '+route);
  }
}
if (!/^Disallow:\s*\/\s*$/m.test(fs.readFileSync(path.join(out,'robots.txt'),'utf8'))) throw Error('robots.txt must disallow crawling');
if (fs.existsSync(path.join(out,'preview')) || fs.existsSync(path.join(out,'api'))) throw Error('Unexpected private route');
const apache = [
  '# pedagog-expert.ru static release', 'DirectoryIndex index.html', 'ErrorDocument 404 /404.html',
  '<IfModule mod_headers.c>', '  Header always set X-Robots-Tag "noindex, nofollow"', '</IfModule>',
  '<Files "opengraph-image">', '  ForceType image/png', '</Files>',
  '<IfModule mod_alias.c>',
];
for (const {source, destination, permanent} of loadRedirects()) {
  if (/[\s"\\]/.test(source + destination)) throw Error('Unsafe redirect in static hosting config');
  apache.push(`  Redirect ${permanent ? 301 : 302} "${source}" "${destination}"`);
}
apache.push('</IfModule>', '');
fs.writeFileSync(path.join(out, '.htaccess'), apache.join('\n'));
console.log('Static SFTP site verified:', Object.keys(manifest.routes).length-1, 'prerendered routes.');

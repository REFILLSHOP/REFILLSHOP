'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = process.cwd();
const failures = [];
let checkedJs = 0, checkedHtml = 0, checkedRefs = 0;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'android/.gradle', 'build'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}
const files = walk(root);
const rel = file => path.relative(root, file).split(path.sep).join('/');
const existsLocal = (raw, from) => {
  const clean = decodeURIComponent(raw.split(/[?#]/, 1)[0]);
  if (!clean || clean.startsWith('data:') || clean.startsWith('blob:') || clean.startsWith('javascript:')) return true;
  let target;
  if (clean.startsWith('/REFILLSHOP/')) target = path.join(root, clean.slice('/REFILLSHOP/'.length));
  else if (clean.startsWith('/')) return true;
  else target = path.resolve(path.dirname(from), clean);
  return target === root || target.startsWith(root + path.sep) ? (fs.existsSync(target) || (!path.extname(target) && fs.existsSync(path.join(root, '404.html')))) : false;
};

for (const file of files.filter(f => /\.js$/.test(f) && !f.includes(path.sep+'android'+path.sep))) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  checkedJs++;
  if (result.status !== 0) failures.push('JS syntax '+rel(file)+': '+(result.stderr || result.stdout).trim());
}
for (const file of files.filter(f => /\.html$/.test(f))) {
  const html = fs.readFileSync(file, 'utf8');
  checkedHtml++;
  const staticHtml = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const ids = [...staticHtml.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]);
  const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  if (dupes.length) failures.push('Duplicate HTML IDs '+rel(file)+': '+dupes.join(', '));
  for (const match of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    const raw = match[1].trim();
    if (!raw || raw.startsWith('#') || /^(?:https?:|mailto:|tel:|sms:|data:|blob:|javascript:)/i.test(raw)) continue;
    checkedRefs++;
    if (!existsLocal(raw, file)) failures.push('Missing local HTML asset '+rel(file)+' -> '+raw);
  }
}
for (const file of files.filter(f => /\.css$/.test(f))) {
  const css = fs.readFileSync(file, 'utf8');
  for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    const raw = match[1].trim();
    if (!raw || decodeURIComponent(raw).startsWith('#') || /^(?:https?:|data:|blob:)/i.test(raw)) continue;
    checkedRefs++;
    if (!existsLocal(raw, file)) failures.push('Missing local CSS asset '+rel(file)+' -> '+raw);
  }
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
if (!manifest.start_url || !manifest.scope || !Array.isArray(manifest.icons) || !manifest.icons.length) failures.push('PWA manifest incomplete');
for (const icon of manifest.icons) if (!existsLocal(icon.src, path.join(root, 'manifest.webmanifest'))) failures.push('Missing PWA icon '+icon.src);
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
if (/url\.pathname\.startsWith\(ROOT\s*\+\s*['"]admin\//.test(sw) === false) failures.push('Service worker must bypass ADM routes');
if (!/offline\.html/.test(sw)) failures.push('Service worker must include offline fallback');
if (/service_role|sb_secret_[A-Za-z0-9_-]{20,}/i.test(files.filter(f => /\.(?:html|js|css|json|webmanifest)$/.test(f) && !f.includes(path.sep+'tests'+path.sep)).map(f => fs.readFileSync(f,'utf8')).join('\n'))) failures.push('Possible privileged Supabase key in public assets');
console.log('REFILLS integrity:', checkedJs, 'JS files,', checkedHtml, 'HTML pages,', checkedRefs, 'local references checked.');
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log('All static integrity checks passed.');

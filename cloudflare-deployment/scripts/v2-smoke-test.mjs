import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const pub = join(root, 'public');
const MAX_IMG_BYTES = 300 * 1024;
const FORBIDDEN = ['YHMX', 'Yhmxcheng', 'bilibili'];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files.push(...await walk(p));
    else files.push(p);
  }
  return files;
}

// 1. /v2/index.html sanity
const v2Html = await readFile(join(pub, 'v2', 'index.html'), 'utf8');
assert.match(v2Html, /src="\/app\/main\.js"/, 'v2/index.html must load /app/main.js');
assert.match(v2Html, /type="module"/, 'v2/index.html must use ES modules');

// 2. Check syntax of every JS module in public/app/
const appFiles = await walk(join(pub, 'app'));
let jsBytes = 0;
let cssBytes = 0;
for (const f of appFiles) {
  const st = await stat(f);
  if (f.endsWith('.js')) {
    jsBytes += st.size;
    const chk = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    assert.equal(chk.status, 0, `Syntax error in ${f}: ${chk.stderr}`);
  } else if (f.endsWith('.css')) {
    cssBytes += st.size;
  }
}

// 3. Verify all 19 assets (1x + 2x) exist and <= 300 KB
const manifestPath = join(pub, 'assets', 'renders', 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const keys = Object.keys(manifest);
assert.equal(keys.length, 19, `Expected 19 assets in manifest, got ${keys.length}`);
let total1x = 0, total2x = 0, maxSingle = 0;
for (const k of keys) {
  const m = manifest[k];
  const s1 = (await stat(join(pub, 'assets', 'renders', m.file1x))).size;
  const s2 = (await stat(join(pub, 'assets', 'renders', m.file2x))).size;
  assert.ok(s1 <= MAX_IMG_BYTES, `${m.file1x} exceeds 300KB (${s1} bytes)`);
  assert.ok(s2 <= MAX_IMG_BYTES, `${m.file2x} exceeds 300KB (${s2} bytes)`);
  total1x += s1;
  total2x += s2;
  maxSingle = Math.max(maxSingle, s1, s2);
}

// 4. Verify self-hosted fonts
const fontFiles = await walk(join(pub, 'fonts'));
let fontBytes = 0;
for (const f of fontFiles) fontBytes += (await stat(f)).size;

// 5. Hard boundary checks: zero forbidden tokens, zero legacy yellow #FFE500 & default privacy placeholder
const scanTargets = [join(pub, 'v2'), join(pub, 'app'), join(pub, 'assets', 'svg')];
const LEGACY_YELLOW_RE = /#ffe500\b|255,\s*229,\s*0/i;
for (const dir of scanTargets) {
  for (const f of await walk(dir)) {
    if (!/\.(html|js|css|svg|json)$/i.test(f)) continue;
    const text = await readFile(f, 'utf8');
    for (const bad of FORBIDDEN) {
      assert.equal(text.toLowerCase().includes(bad.toLowerCase()), false, `Forbidden reference "${bad}" found in ${f}`);
    }
    assert.equal(LEGACY_YELLOW_RE.test(text), false, `Legacy yellow accent (#FFE500 / 255,229,0) found in ${f}`);
  }
}

const configSrc = await readFile(join(pub, 'app', 'config.js'), 'utf8');
assert.match(configSrc, /privacyMode:\s*'placeholder'/, 'Default privacyMode must be placeholder');
assert.match(configSrc, /useRealRoster:\s*false/, 'Default useRealRoster must be false');
assert.match(configSrc, /非官方/, 'Unofficial notice must be present in config.js');

// 6. Verify legacy entrypoints remain untouched (basic presence check)
for (const legacy of ['index.html', 'entry/index.html', 'sphere/index.html']) {
  const txt = await readFile(join(pub, legacy), 'utf8');
  assert.ok(txt.length > 0, `Legacy ${legacy} must remain intact`);
}

console.log('V2 HUD smoke tests passed.');
console.log(JSON.stringify({
  jsModulesTotalKB: +(jsBytes / 1024).toFixed(1),
  cssTotalKB: +(cssBytes / 1024).toFixed(1),
  fontsTotalKB: +(fontBytes / 1024).toFixed(1),
  assets1xTotalKB: +(total1x / 1024).toFixed(1),
  assets2xTotalKB: +(total2x / 1024).toFixed(1),
  maxSingleImageKB: +(maxSingle / 1024).toFixed(1),
  assetCount: keys.length,
}, null, 2));

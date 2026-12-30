import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const pub = join(root, 'public');
const MAX_IMG_1X = 200 * 1024;
const MAX_IMG_2X = 260 * 1024;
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

// 1. /v2/index.html sanity & stylesheet existence check
const v2Html = await readFile(join(pub, 'v2', 'index.html'), 'utf8');
assert.match(v2Html, /src="\/app\/main\.js"/, 'v2/index.html must load /app/main.js');
assert.match(v2Html, /type="module"/, 'v2/index.html must use ES modules');
for (const m of v2Html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)) {
  const cssPath = join(pub, m[1].replace(/^\//, ''));
  const st = await stat(cssPath);
  assert.ok(st.size > 0, `Stylesheet missing or empty: ${m[1]}`);
}

// 2. Syntax check every JS module in public/app/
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

// 3. Verify manifest assets: real 2.0x @2x ratio, file caps, ZERO orphan webp files
const rendersDir = join(pub, 'assets', 'renders');
const manifest = JSON.parse(await readFile(join(rendersDir, 'manifest.json'), 'utf8'));
const keys = Object.keys(manifest);
assert.ok(keys.length >= 29, `Expected >= 29 asset pairs in manifest, got ${keys.length}`);
const expectedTopWebp = new Set();
let total1x = 0, total2x = 0, maxSingle = 0;
for (const k of keys) {
  const m = manifest[k];
  assert.equal(m.w2, m.w1 * 2, `${k}: @2x width (${m.w2}) must be exact 2.0x of 1x (${m.w1})`);
  assert.equal(m.h2, m.h1 * 2, `${k}: @2x height (${m.h2}) must be exact 2.0x of 1x (${m.h1})`);
  expectedTopWebp.add(m.file1x);
  expectedTopWebp.add(m.file2x);
  const s1 = (await stat(join(rendersDir, m.file1x))).size;
  const s2 = (await stat(join(rendersDir, m.file2x))).size;
  assert.ok(s1 <= MAX_IMG_1X, `${m.file1x} exceeds 200KB (${s1} bytes)`);
  assert.ok(s2 <= MAX_IMG_2X, `${m.file2x} exceeds 260KB (${s2} bytes)`);
  total1x += s1;
  total2x += s2;
  maxSingle = Math.max(maxSingle, s1, s2);
}
for (const e of await readdir(rendersDir, { withFileTypes: true })) {
  if (e.isFile() && e.name.endsWith('.webp')) {
    assert.ok(expectedTopWebp.has(e.name), `Orphan unmanifested webp found: ${e.name}`);
  }
}

// Verify turntable sequences exist
for (const [slug, count] of [['northgate', 31], ['ruziniu', 17], ['yexihu', 17]]) {
  const tFiles = (await readdir(join(rendersDir, 'turntable', slug))).filter(n => n.endsWith('.webp'));
  assert.equal(tFiles.length, count, `Turntable ${slug} expected ${count} frames, got ${tFiles.length}`);
}

// 4. Verify self-hosted fonts
const fontFiles = await walk(join(pub, 'fonts'));
let fontBytes = 0;
for (const f of fontFiles) fontBytes += (await stat(f)).size;

// 5. Hard boundary checks: zero forbidden tokens, zero legacy yellow #FFE500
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

// 6. Privacy & Security hard boundaries (Claude P0-2 / P0-3)
const configSrc = await readFile(join(pub, 'app', 'config.js'), 'utf8');
assert.match(configSrc, /privacyMode:\s*'placeholder'/, 'Default privacyMode must be placeholder');
assert.match(configSrc, /useRealRoster:\s*false/, 'Default useRealRoster must be false');
assert.match(configSrc, /非官方/, 'Unofficial notice must be present in config.js');

const guideSrc = await readFile(join(pub, 'app', 'ui', 'guide-modal.js'), 'utf8');
assert.equal(guideSrc.includes('btnTogglePrivacy'), false, 'Visitor privacy toggle must be removed');
const mainSrc = await readFile(join(pub, 'app', 'main.js'), 'utf8');
assert.equal(mainSrc.includes('CS2_DEBUG'), false, 'window.CS2_DEBUG must be removed in production');
const apiSrc = await readFile(join(pub, 'app', 'api.js'), 'utf8');
assert.match(apiSrc, /assertNotPlaceholderWrite/, 'Placeholder UNIT-* write guard must be present in api.js');

// 7. SITE_STRUCTURE.md & zero-rewrite photo sphere assertions
const homeSrc = await readFile(join(pub, 'app', 'views', 'home.js'), 'utf8');
assert.equal(/(?:navigate\(['"]\/sphere|data-go="\/sphere|href="\/sphere)/.test(homeSrc), false, 'Home overview must NOT directly link to /sphere');
const sphereSrc = await readFile(join(pub, 'app', 'views', 'sphere.js'), 'utf8');
assert.match(sphereSrc, /spFrontWorld/, 'Sphere must reuse dual #world/#frontWorld title occlusion');
assert.match(sphereSrc, /circularDrag/, 'Sphere must reuse circularDrag() rim roll physics');
assert.match(sphereSrc, /shufflePhoto/, 'Sphere must reuse shufflePhoto() 3-layer deck animation');

// 8. Verify legacy entrypoints remain intact
for (const legacy of ['index.html', 'entry/index.html', 'sphere/index.html', 'script.js', 'style.css']) {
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
  assetPairs: keys.length,
}, null, 2));

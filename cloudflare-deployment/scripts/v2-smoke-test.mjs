import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const pub = join(root, 'public');
const MAX_IMG_1X = 200 * 1024;
const MAX_IMG_2X = 260 * 1024;
// Note: MIT attribution for Yhmx6/YHMX is intentionally allowed in THIRD_PARTY_NOTICES.txt and code headers.
const FORBIDDEN = ['Yhmxcheng', 'bilibili'];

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

// 1. /v2/index.html sanity, local vendor GSAP & stylesheet checks
const v2Html = await readFile(join(pub, 'v2', 'index.html'), 'utf8');
assert.match(v2Html, /src="\/app\/vendor\/gsap\.min\.js"/, 'v2/index.html must load local vendor gsap.min.js');
assert.match(v2Html, /src="\/app\/main\.js"/, 'v2/index.html must load /app/main.js');
assert.match(v2Html, /type="module"/, 'v2/index.html must use ES modules');
const gsapStat = await stat(join(pub, 'app', 'vendor', 'gsap.min.js'));
assert.ok(gsapStat.size > 40000, 'Local vendor gsap.min.js missing or truncated');
for (const m of v2Html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)) {
  const cssPath = join(pub, m[1].replace(/^\//, ''));
  const st = await stat(cssPath);
  assert.ok(st.size > 0, `Stylesheet missing or empty: ${m[1]}`);
}

// 2. MIT Third-party notices check
const notices = await readFile(join(pub, 'app', 'THIRD_PARTY_NOTICES.txt'), 'utf8');
assert.match(notices, /MIT License/, 'THIRD_PARTY_NOTICES.txt must include MIT License');
assert.match(notices, /Copyright \(c\) 2026 YHMX/, 'THIRD_PARTY_NOTICES.txt must credit YHMX MIT');

// 3. Syntax check every non-vendor JS module in public/app/
const appFiles = await walk(join(pub, 'app'));
let jsBytes = 0;
let cssBytes = 0;
for (const f of appFiles) {
  const st = await stat(f);
  if (f.endsWith('.js')) {
    jsBytes += st.size;
    if (!f.includes('vendor')) {
      const chk = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
      assert.equal(chk.status, 0, `Syntax error in ${f}: ${chk.stderr}`);
    }
  } else if (f.endsWith('.css')) {
    cssBytes += st.size;
  }
}

// 4. Verify manifest assets: real 2.0x @2x ratio, file caps, ZERO orphan webp files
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

// Verify Depth Anything V2 clean color + RG16 depth maps exist for all 3 landmarks + route clay map
for (const slug of ['northgate', 'ruziniu', 'yexihu', 'route']) {
  const cPath = join(rendersDir, 'depth', `${slug}_color.webp`);
  const dPath = join(rendersDir, 'depth', `${slug}_depth_rg16.png`);
  const cSz = (await stat(cPath)).size;
  const dSz = (await stat(dPath)).size;
  assert.ok(cSz > 20000 && cSz <= MAX_IMG_1X, `${slug}_color.webp out of bounds (${cSz} bytes)`);
  assert.ok(dSz > 50000, `${slug}_depth_rg16.png missing or truncated (${dSz} bytes)`);
}

// Verify arrived compressed Hyper3D 3D GLB models (< 900 KB each)
const modelsDir = join(pub, 'assets', 'models');
for (const slug of ['lights', 'basketball', 'welcome']) {
  const mSz = (await stat(join(modelsDir, `${slug}.glb`))).size;
  assert.ok(mSz > 50000 && mSz < 900 * 1024, `${slug}.glb size out of bounds (${mSz} bytes)`);
}

// 5. Verify self-hosted fonts
const fontFiles = await walk(join(pub, 'fonts'));
let fontBytes = 0;
for (const f of fontFiles) fontBytes += (await stat(f)).size;

// 6. Hard boundary checks: zero forbidden tokens, zero legacy yellow #FFE500
const scanTargets = [join(pub, 'v2'), join(pub, 'app'), join(pub, 'assets', 'svg')];
const LEGACY_YELLOW_RE = /#ffe500\b|255,\s*229,\s*0/i;
for (const dir of scanTargets) {
  for (const f of await walk(dir)) {
    if (f.includes('vendor')) continue;
    if (!/\.(html|js|css|svg|json)$/i.test(f)) continue;
    const text = await readFile(f, 'utf8');
    for (const bad of FORBIDDEN) {
      assert.equal(text.toLowerCase().includes(bad.toLowerCase()), false, `Forbidden reference "${bad}" found in ${f}`);
    }
    assert.equal(LEGACY_YELLOW_RE.test(text), false, `Legacy yellow accent (#FFE500 / 255,229,0) found in ${f}`);
  }
}

// 7. Privacy & Security hard boundaries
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

// 8. Feature rules for all 13 fixes
const archiveSrc = await readFile(join(pub, 'app', 'views', 'archive.js'), 'utf8');
assert.equal(archiveSrc.includes('arch-inline-explode'), false, 'Disassembly view must be removed from archive.js');
assert.match(archiveSrc, /createGlbStage/, 'Archive must use real 3D GLB stage');
assert.match(archiveSrc, /arch-fs-reader/, 'Archive must use full-viewport story reader');
assert.match(archiveSrc, /aSixBtn/, 'Archive must keep standard six-view');
const homeSrc = await readFile(join(pub, 'app', 'views', 'home.js'), 'utf8');
assert.equal(/(?:navigate\(['"]\/sphere|data-go="\/sphere|href="\/sphere)/.test(homeSrc), false, 'Home overview must NOT directly link to /sphere');
assert.equal(homeSrc.includes('sakura-dial'), false, 'Sakura dial must be removed from home.js');
assert.equal(homeSrc.includes('homeDepthBtn'), false, 'Depth map view button must be removed from home.js');
assert.match(homeSrc, /maxYawDeg:\s*8/, 'Home maxYawDeg must be 8');
assert.match(homeSrc, /maxPitchDeg:\s*8/, 'Home maxPitchDeg must be 8');
const notesSrc = await readFile(join(pub, 'app', 'views', 'notes.js'), 'utf8');
assert.match(notesSrc, /renderPosterPlatesHTML/, 'Notes must include 3-plate spot-color separation');
assert.match(notesSrc, /openPosterLightbox/, 'Notes must include full-viewport poster zoom lightbox');
const gallerySrc = await readFile(join(pub, 'app', 'views', 'gallery.js'), 'utf8');
assert.match(gallerySrc, /data-f="compare"/, 'Gallery must include color/contour split curtain');
assert.match(gallerySrc, /openNegativesModal/, 'Gallery must include 4-layer spatial negatives');
assert.match(gallerySrc, /CONFIG\.campuses\.map/, 'Gallery must display strictly the 3 Home landmarks');
const sphereSrc = await readFile(join(pub, 'app', 'views', 'sphere.js'), 'utf8');
assert.match(sphereSrc, /spFrontWorld/, 'Sphere must reuse dual #world/#frontWorld title occlusion');
assert.match(sphereSrc, /circularDrag/, 'Sphere must reuse circularDrag() rim roll physics');
assert.match(sphereSrc, /shufflePhoto/, 'Sphere must reuse shufflePhoto() 3-layer deck animation');

// 9. Verify legacy entrypoints remain intact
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

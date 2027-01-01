/**
 * Section Cartography — Real Landscape Depth Slice (Item 5)
 * Adapted from YHMX · Field Terminal src/transect.js (MIT License, Copyright (c) 2026 YHMX).
 * Samples the real Depth Anything V2 RG16 depth map of each of the 3 clean USTC landmarks along
 * a live-draggable horizontal cut line A—A' overlaid directly on the landmark photo.
 * Explicitly labeled as relative landscape depth profile (NOT measured geodesic elevation).
 */
import { CONFIG } from '../config.js';
import { store, subscribe, playTick } from '../store.js';
import { toast } from '../ui/dialog.js';

const SAMPLES = 128;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
}

export async function renderSectionView(container, { navigate }) {
  let siteIdx = 0;
  let slicePct = 52; // 8..92% vertical scan position across landmark photo
  let viewMode = 'iso';
  let activeDepthGrid = null; // { w, h, data: Float32Array }
  const depthCache = new Map();

  container.innerHTML = `
    <section class="section-view" aria-label="景观深度剖面制图">
      <div class="section-left">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
          <button class="btn-outline btn-sm" type="button" id="secBackHome">← 返回总览</button>
          <span class="mono" style="font-size:10px;color:var(--ink-soft)">TRANSECT // 景观深度剖面</span>
        </div>
        <div class="section-counter"><b id="secPctText">052</b><span> %</span></div>
        <div class="mono" style="font-size:10px;color:var(--ink-soft)" id="secSiteLabel">01 老北门 · 相对景深切片 A—A′</div>

        <div class="section-sites" id="secSites">
          ${CONFIG.campuses.map((c, i) => `<button type="button" data-site="${i}" class="${i === 0 ? 'active' : ''}">${c.num} ${c.shortName}</button>`).join('')}
        </div>

        <div class="section-modes">
          <button class="btn-dark btn-sm" type="button" data-mode="iso">轴测</button>
          <button class="btn-outline btn-sm" type="button" data-mode="front">平视</button>
          <button class="btn-outline btn-sm" type="button" data-mode="top">俯视</button>
        </div>

        <label class="mono" style="display:block;font-size:10px;margin:12px 0 6px" for="secSlider">剖面线位置 SLICE A—A′（可直接在右图拖拽）</label>
        <input class="section-slider" id="secSlider" type="range" min="10" max="90" value="${slicePct}">

        <p class="section-summary" id="secDisclaimer">
          注：本剖面采自 Depth Anything V2 景观深度场（相对景深剖面），非实测大地海拔高程。向右滑动或拖动右图蓝线，即可查看该行像素与相邻 12 条切面的相对近远轮廓。
        </p>

        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn-accent btn-sm" type="button" id="secExportBtn">导出剖面 PNG »</button>
          <button class="btn-outline btn-sm" type="button" id="secBackBtn">返回全线图</button>
        </div>
      </div>

      <div class="section-right-stack">
        <div class="section-photo-box" id="secPhotoBox" aria-label="点击或拖拽移动剖面切割线">
          <img id="secPhotoImg" src="${CONFIG.campuses[0].depthColor}" alt="${CONFIG.campuses[0].name}" draggable="false">
          <div class="sec-cut-line" id="secCutLine" style="top:${slicePct}%">
            <span class="sec-cut-tag left">A</span>
            <span class="sec-cut-tag right">A′ · ${slicePct}%</span>
          </div>
        </div>

        <div class="section-canvas-borderless">
          <canvas id="secCanvas" width="980" height="260"></canvas>
        </div>
        <div class="section-plot-card">
          <div class="section-plot-head">
            <span>RELATIVE DEPTH CROSS-SECTION // 12 NEIGHBOR SLICES</span>
            <span id="secPlotCode">A — A′ // 01 老北门</span>
          </div>
          <svg id="secPlotSvg" class="section-plot-svg" viewBox="0 0 420 124" aria-label="景观相对景深断面图"></svg>
        </div>
      </div>
    </section>
  `;

  const photoBox = container.querySelector('#secPhotoBox');
  const photoImg = container.querySelector('#secPhotoImg');
  const cutLine = container.querySelector('#secCutLine');
  const slider = container.querySelector('#secSlider');
  const canvas = container.querySelector('#secCanvas');
  const ctx = canvas.getContext('2d');
  const plotSvg = container.querySelector('#secPlotSvg');

  const hatchCanvas = document.createElement('canvas');
  hatchCanvas.width = 12; hatchCanvas.height = 12;
  const hctx = hatchCanvas.getContext('2d');
  hctx.fillStyle = '#1E6FEB'; hctx.fillRect(0, 0, 12, 12);
  hctx.strokeStyle = 'rgba(255,255,255,0.28)'; hctx.lineWidth = 1.6;
  hctx.beginPath(); hctx.moveTo(-2, 10); hctx.lineTo(10, -2); hctx.moveTo(2, 14); hctx.lineTo(14, 2); hctx.stroke();
  const hatchPat = ctx.createPattern(hatchCanvas, 'repeat');

  async function ensureDepth(campus) {
    if (depthCache.has(campus.id)) return depthCache.get(campus.id);
    const im = await loadImage(campus.depthMap);
    const w = im.naturalWidth, h = im.naturalHeight;
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(im, 0, 0);
    const px = octx.getImageData(0, 0, w, h).data;
    const data = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) data[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 65535;
    const entry = { w, h, data };
    depthCache.set(campus.id, entry);
    return entry;
  }

  function sampleRow(pctVal) {
    if (!activeDepthGrid) return new Array(SAMPLES).fill(0.2);
    const { w, h, data } = activeDepthGrid;
    const y = Math.max(0, Math.min(h - 1, Math.round((pctVal / 100) * (h - 1))));
    const out = new Array(SAMPLES);
    for (let i = 0; i < SAMPLES; i++) {
      const x = Math.round((i / (SAMPLES - 1)) * (w - 1));
      out[i] = data[y * w + x];
    }
    return out;
  }

  function drawAll() {
    const c = CONFIG.campuses[siteIdx];
    const isDark = store.settings.theme === 'dark';
    cutLine.style.top = `${slicePct}%`;
    cutLine.querySelector('.right').textContent = `A′ · ${slicePct}%`;
    container.querySelector('#secPctText').textContent = String(slicePct).padStart(3, '0');
    container.querySelector('#secSiteLabel').textContent = `${c.num} ${c.shortName} · 相对景深切片 A—A′`;
    container.querySelector('#secPlotCode').textContent = `A — A′ // ${c.num} ${c.shortName} · ROW ${slicePct}%`;

    // 1. SVG cross-section plot with 12 real neighbor rows
    const scale = 96;
    const toPath = arr => arr.map((h, i) => `${i ? 'L' : 'M'}${((i / (SAMPLES - 1)) * 420).toFixed(1)},${(116 - h * scale).toFixed(1)}`).join('');
    const neighborOffs = [-12, -10, -8, -6, -4, -2, 2, 4, 6, 8, 10, 12];
    const ghostPaths = neighborOffs.map(off => `<path d="${toPath(sampleRow(Math.max(2, Math.min(98, slicePct + off * 0.9))))}"/>`).join('');
    const mainCurve = toPath(sampleRow(slicePct));
    const fillPath = `${mainCurve} V118 H0 Z`;
    const inkStroke = isDark ? '#E9EEF5' : '#14181F';
    const ghostStroke = isDark ? 'rgba(186,208,232,0.28)' : 'rgba(20,24,31,0.22)';

    plotSvg.innerHTML = `
      <defs>
        <pattern id="secSvgHatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(35)">
          <path d="M1 0v7" stroke="#FFFFFF" stroke-width="1"/>
        </pattern>
      </defs>
      <g fill="none" stroke="${ghostStroke}" stroke-width="0.9">${ghostPaths}</g>
      <path d="${fillPath}" fill="#1E6FEB" opacity="0.86"/>
      <path d="${fillPath}" fill="url(#secSvgHatch)" opacity="0.28"/>
      <g fill="none" stroke-width="1.6">
        <path d="${mainCurve}" stroke="#F472B6" transform="translate(2,-2)" opacity="0.68"/>
        <path d="${mainCurve}" stroke="#2E9BFF" transform="translate(-2,2)" opacity="0.68"/>
        <path d="${mainCurve}" stroke="${inkStroke}" stroke-width="2.5"/>
      </g>
      <line x1="0" y1="118" x2="420" y2="118" stroke="${inkStroke}" stroke-width="1.8"/>
    `;

    // 2. Multi-slice isometric/front/top canvas built strictly from real depth rows
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const padL = 52, padR = 128, baseY = H - 30;
    const spanW = W - padL - padR;
    const layers = viewMode === 'iso' ? 12 : (viewMode === 'top' ? 8 : 1);
    const stepX = viewMode === 'iso' ? 9 : 0;
    const stepY = viewMode === 'iso' ? -7.5 : (viewMode === 'top' ? -18 : 0);
    const midIdx = Math.floor(layers / 2);

    for (let layer = layers - 1; layer >= 0; layer--) {
      const rowPct = viewMode === 'front' ? slicePct : Math.max(4, Math.min(96, slicePct + (layer - midIdx) * 3.2));
      const prof = sampleRow(rowPct);
      const ox = layer * stepX, oy = layer * stepY;
      const isActive = layer === midIdx || viewMode === 'front';

      ctx.beginPath();
      ctx.moveTo(padL + ox, baseY + oy);
      for (let i = 0; i < SAMPLES; i++) {
        const x = padL + (i / (SAMPLES - 1)) * spanW + ox;
        const hScale = viewMode === 'top' ? 0.28 : 0.78;
        ctx.lineTo(x, baseY - prof[i] * (H - 80) * hScale + oy);
      }
      ctx.lineTo(padL + spanW + ox, baseY + oy);
      ctx.closePath();

      if (isActive) {
        ctx.fillStyle = hatchPat || '#1E6FEB';
        ctx.fill();
        ctx.strokeStyle = isDark ? '#2E9BFF' : '#14181F';
        ctx.lineWidth = 2.0;
        ctx.stroke();
      } else {
        ctx.fillStyle = isDark ? 'rgba(24,33,46,0.34)' : 'rgba(19,23,30,0.16)';
        ctx.fill();
        ctx.strokeStyle = isDark ? 'rgba(148,178,212,0.22)' : 'rgba(19,23,30,0.22)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
    ctx.fillStyle = isDark ? 'rgba(233,238,245,0.68)' : 'rgba(20,24,31,0.65)';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left'; ctx.fillText(`DEPTH-V2 RELATIVE PROFILE // ${c.shortName}`, padL, H - 10);
    ctx.textAlign = 'right'; ctx.fillText(`ROW ${slicePct}% · ${viewMode.toUpperCase()}`, padL + spanW, H - 10);
  }

  async function selectSite(idx) {
    siteIdx = idx;
    const c = CONFIG.campuses[idx];
    photoImg.src = c.depthColor;
    photoImg.alt = c.name;
    container.querySelectorAll('[data-site]').forEach((b, i) => b.classList.toggle('active', i === idx));
    activeDepthGrid = await ensureDepth(c);
    drawAll();
  }

  // Interactive click/drag directly on the landmark photo to move cut line A—A'
  let dragLine = false;
  const setFromClientY = cy => {
    const r = photoBox.getBoundingClientRect();
    if (!r.height) return;
    slicePct = Math.round(Math.max(10, Math.min(90, ((cy - r.top) / r.height) * 100)));
    slider.value = String(slicePct);
    drawAll();
  };
  photoBox.addEventListener('pointerdown', e => { dragLine = true; photoBox.setPointerCapture?.(e.pointerId); setFromClientY(e.clientY); });
  photoBox.addEventListener('pointermove', e => { if (dragLine) setFromClientY(e.clientY); });
  photoBox.addEventListener('pointerup', () => { dragLine = false; });
  photoBox.addEventListener('pointercancel', () => { dragLine = false; });

  slider.addEventListener('input', e => { slicePct = Number(e.target.value); drawAll(); });
  container.querySelectorAll('[data-site]').forEach(btn => btn.addEventListener('click', () => {
    playTick(760 + Number(btn.dataset.site) * 70, 0.02);
    selectSite(Number(btn.dataset.site));
  }));
  container.querySelectorAll('[data-mode]').forEach(btn => btn.addEventListener('click', () => {
    viewMode = btn.dataset.mode;
    container.querySelectorAll('[data-mode]').forEach(b => { b.className = b === btn ? 'btn-dark btn-sm' : 'btn-outline btn-sm'; });
    drawAll();
  }));
  container.querySelector('#secExportBtn').addEventListener('click', () => {
    const a = document.createElement('a');
    a.download = `cs2-depth-section-${CONFIG.campuses[siteIdx].id}-${slicePct}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    toast('已导出景观深度剖面 PNG');
  });
  container.querySelector('#secBackBtn').addEventListener('click', () => navigate('/route'));
  container.querySelector('#secBackHome').addEventListener('click', () => navigate('/home'));

  const unsub = subscribe(ev => { if (ev === 'settings') drawAll(); });
  await selectSite(0);
  return () => unsub();
}

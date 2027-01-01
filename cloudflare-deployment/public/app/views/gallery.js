/**
 * Visual Gallery — Strictly the 3 Clean Home Landmarks (Items 8 & 9)
 * - Removed extra activity images; film strip & counter show 01/03 .. 03/03
 * - Guaranteed style-to-photo sync across 原片 / 冷蓝双调 / 等高线稿 / 对照 / 拍立得即时成像
 * - Keeps draggable split curtain & 4-layer spatial negatives modal
 */
import { CONFIG } from '../config.js';
import { openDialog, toast, escapeHtml } from '../ui/dialog.js';
import { openNegativesModal } from '../ui/negatives-modal.js';

const STYLE_LABELS = {
  raw: '原片',
  duotone: '冷蓝双调',
  contour: '等高线稿',
  compare: '原彩/线稿对照',
};

export async function renderGalleryView(container, { query, navigate }) {
  const stills = CONFIG.campuses.map(c => ({
    id: c.id,
    num: c.num,
    title: `${c.num} ${c.name}`,
    date: '2026-09-01',
    src: c.depthColor || c.still,
    loc: c.en,
    coord: c.coord,
  }));

  const reqCampus = query?.get('campus');
  let idx = reqCampus ? Math.max(0, stills.findIndex(s => s.id === reqCampus)) : 0;
  let filter = 'raw';
  let splitPct = 50;
  let activeNeg = null;
  let activePolaroid = null;
  let renderSeq = 0;

  container.innerHTML = `
    <section class="gallery-view" aria-label="影像记录">
      <div class="gal-media-stage" id="gMediaStage">
        <img class="gal-img" id="gImg" src="${stills[idx].src}" alt="${escapeHtml(stills[idx].title)}">
        <canvas class="gal-filter-canvas" id="gCanvas" hidden></canvas>
        <div class="gal-split-bar" id="gSplitBar" hidden role="slider" aria-label="原彩与线稿对照分隔线" aria-valuemin="5" aria-valuemax="95" aria-valuenow="50" tabindex="0">
          <span class="gal-split-handle">原彩 ◄ ► 线稿</span>
        </div>
      </div>
      <div class="gal-vignette"></div>
      <svg class="gal-hud-ring hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <ellipse cx="720" cy="450" rx="540" ry="198" transform="rotate(-7 720 450)" fill="none" stroke="rgba(46,155,255,0.40)" stroke-width="0.9" stroke-dasharray="6 6"/>
        <circle cx="720" cy="450" r="210" fill="none" stroke="rgba(186,208,232,0.22)" stroke-width="0.8"/>
        <line x1="720" y1="420" x2="720" y2="480" stroke="#2E9BFF" stroke-width="0.9"/>
        <line x1="690" y1="450" x2="750" y2="450" stroke="#2E9BFF" stroke-width="0.9"/>
        <circle cx="1174" cy="376" r="4" fill="#F472B6"/>
      </svg>

      <div class="gal-head" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="gBackHome">← 返回总览</button>
        <button class="btn-accent btn-sm" type="button" id="gNegBtn">空间底片四层展开</button>
        <span class="mono" style="font-size:10px;letter-spacing:.12em;opacity:.88">GALLERY // 3 LANDMARKS</span>
      </div>

      <div class="gal-bottom">
        <div class="gal-caption">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="tag-num" id="gNum">${String(idx + 1).padStart(2, '0')} / ${String(stills.length).padStart(2, '0')}</span>
            <span class="mono" style="font-size:10px;opacity:.82" id="gStyleTag">原片</span>
          </div>
          <h2 id="gTitle">${escapeHtml(stills[idx].title)}</h2>
        </div>

        <div class="gal-thumbs film-strip" id="gThumbs"></div>

        <div class="gal-controls">
          <button class="gal-filter-btn active" type="button" data-f="raw">原片</button>
          <button class="gal-filter-btn" type="button" data-f="duotone">冷蓝双调</button>
          <button class="gal-filter-btn" type="button" data-f="contour">等高线稿</button>
          <button class="gal-filter-btn" type="button" data-f="compare">对照</button>
          <button class="gal-shutter" type="button" id="gShutter" title="拍立得即时成像（含当前风格）" aria-label="拍立得即时成像">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/></svg>
          </button>
          <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="gSphereBtn">3D 照片球 ↗</button>
        </div>
      </div>
    </section>
  `;

  const imgEl = container.querySelector('#gImg');
  const canvas = container.querySelector('#gCanvas');
  const mediaStage = container.querySelector('#gMediaStage');
  const splitBar = container.querySelector('#gSplitBar');
  const styleTag = container.querySelector('#gStyleTag');

  function loadImageForCanvas(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  }

  function drawContourOnCanvas(targetCanvas, sourceImg, W, H) {
    targetCanvas.width = W;
    targetCanvas.height = H;
    const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(sourceImg, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data;
    const out = ctx.createImageData(W, H);
    const o = out.data;
    const gray = (x, y) => {
      const i = (y * W + x) * 4;
      return d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    };
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const gx = gray(x + 1, y) - gray(x - 1, y);
        const gy = gray(x, y + 1) - gray(x, y - 1);
        const mag = Math.sqrt(gx * gx + gy * gy);
        const t = Math.max(0, Math.min(1, (mag - 12) / 38));
        const i = (y * W + x) * 4;
        o[i] = Math.round(237 + (22 - 237) * t);
        o[i + 1] = Math.round(240 + (98 - 240) * t);
        o[i + 2] = Math.round(243 + (235 - 243) * t);
        o[i + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
  }

  function drawDuotoneOnCanvas(targetCanvas, sourceImg, W, H) {
    targetCanvas.width = W;
    targetCanvas.height = H;
    const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(sourceImg, 0, 0, W, H);
    const id = ctx.getImageData(0, 0, W, H);
    const p = id.data;
    for (let i = 0; i < p.length; i += 4) {
      const l = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) / 255;
      // Cool slate navy -> USTC cobalt -> ice white
      const c = Math.pow(l, 0.92);
      p[i] = Math.round(14 + (226 - 14) * c);
      p[i + 1] = Math.round(32 + (238 - 32) * c);
      p[i + 2] = Math.round(68 + (252 - 68) * c);
    }
    ctx.putImageData(id, 0, 0);
  }

  const syncSplitClip = () => {
    if (filter === 'compare') {
      canvas.style.clipPath = `inset(0 0 0 ${splitPct}%)`;
      splitBar.style.left = `${splitPct}%`;
      splitBar.setAttribute('aria-valuenow', String(Math.round(splitPct)));
    } else {
      canvas.style.clipPath = 'none';
    }
  };

  async function syncVisual() {
    const seq = ++renderSeq;
    const st = stills[idx];
    container.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('active', b.dataset.f === filter));
    styleTag.textContent = STYLE_LABELS[filter] || '原片';
    container.querySelector('#gNum').textContent = `${String(idx + 1).padStart(2, '0')} / ${String(stills.length).padStart(2, '0')}`;
    container.querySelector('#gTitle').textContent = st.title;
    container.querySelectorAll('.gal-thumb').forEach((b, k) => b.classList.toggle('active', k === idx));

    imgEl.src = st.src;
    imgEl.alt = st.title;

    if (filter === 'raw') {
      canvas.hidden = true;
      splitBar.hidden = true;
      canvas.style.clipPath = 'none';
      imgEl.className = 'gal-img';
      return;
    }

    try {
      const freshImg = await loadImageForCanvas(st.src);
      if (seq !== renderSeq) return;
      const W = Math.min(1120, Math.max(640, Math.round(mediaStage.clientWidth || 960)));
      const H = Math.round((W * 9) / 16);
      if (filter === 'duotone') {
        drawDuotoneOnCanvas(canvas, freshImg, W, H);
        splitBar.hidden = true;
        canvas.hidden = false;
        canvas.style.clipPath = 'none';
      } else {
        drawContourOnCanvas(canvas, freshImg, W, H);
        canvas.hidden = false;
        splitBar.hidden = filter !== 'compare';
        syncSplitClip();
      }
      imgEl.className = 'gal-img';
    } catch {
      canvas.hidden = true;
      splitBar.hidden = true;
    }
  }

  let draggingSplit = false;
  const updateSplitFromClientX = cx => {
    const r = mediaStage.getBoundingClientRect();
    if (!r.width) return;
    splitPct = Math.max(5, Math.min(95, ((cx - r.left) / r.width) * 100));
    syncSplitClip();
  };
  splitBar.addEventListener('pointerdown', e => { draggingSplit = true; splitBar.setPointerCapture?.(e.pointerId); updateSplitFromClientX(e.clientX); });
  mediaStage.addEventListener('pointermove', e => { if (draggingSplit && filter === 'compare') updateSplitFromClientX(e.clientX); });
  const endSplit = () => { draggingSplit = false; };
  mediaStage.addEventListener('pointerup', endSplit);
  mediaStage.addEventListener('pointercancel', endSplit);
  splitBar.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { splitPct = Math.max(5, splitPct - 5); syncSplitClip(); }
    if (e.key === 'ArrowRight') { splitPct = Math.min(95, splitPct + 5); syncSplitClip(); }
  });

  const thumbs = container.querySelector('#gThumbs');
  thumbs.innerHTML = stills.map((s, i) => `<button type="button" class="gal-thumb ${i === idx ? 'active' : ''}" data-i="${i}" title="${escapeHtml(s.title)}"><img src="${escapeHtml(s.src)}" alt="${escapeHtml(s.title)}"></button>`).join('');
  thumbs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { idx = Number(b.dataset.i); syncVisual(); }));

  container.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { filter = b.dataset.f; syncVisual(); }));
  container.querySelector('#gBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#gSphereBtn').addEventListener('click', () => navigate('/sphere'));
  const launchNegatives = () => {
    const st = stills[idx];
    activeNeg?.close?.();
    activeNeg = openNegativesModal({ title: st.title, src: st.src, coord: st.coord });
  };
  container.querySelector('#gNegBtn').addEventListener('click', launchNegatives);

  // Polaroid shutter modal renders the EXACT CURRENT photo + ACTIVE style!
  container.querySelector('#gShutter').addEventListener('click', async () => {
    const st = stills[idx];
    const modeNow = filter;
    const freshImg = await loadImageForCanvas(st.src);
    const comp = document.createElement('canvas');
    comp.width = 960; comp.height = 540;
    const cctx = comp.getContext('2d');
    if (modeNow === 'raw') {
      cctx.drawImage(freshImg, 0, 0, 960, 540);
    } else if (modeNow === 'duotone') {
      drawDuotoneOnCanvas(comp, freshImg, 960, 540);
    } else if (modeNow === 'contour') {
      drawContourOnCanvas(comp, freshImg, 960, 540);
    } else {
      cctx.drawImage(freshImg, 0, 0, 960, 540);
      const tmp = document.createElement('canvas');
      drawContourOnCanvas(tmp, freshImg, 960, 540);
      const splitX = Math.round((splitPct / 100) * 960);
      cctx.drawImage(tmp, splitX, 0, 960 - splitX, 540, splitX, 0, 960 - splitX, 540);
      cctx.fillStyle = '#2E9BFF';
      cctx.fillRect(splitX - 2, 0, 4, 540);
    }
    const styledDataUrl = comp.toDataURL('image/png');

    activePolaroid?.close?.();
    const h = openDialog({
      title: `拍立得即时成像 · ${STYLE_LABELS[modeNow]}`,
      badge: 'STILL',
      content: `
        <div class="polaroid-card">
          <div class="polaroid-clip" aria-hidden="true"><span></span></div>
          <img src="${styledDataUrl}" alt="${escapeHtml(st.title)}（${STYLE_LABELS[modeNow]}）">
          <div class="polaroid-meta">
            <div>
              <div style="font-weight:800;font-size:17px">${escapeHtml(st.title)}</div>
              <div class="mono" style="font-size:9px;opacity:.65;margin-top:2px">CS·2 / ${STYLE_LABELS[modeNow]} / ${escapeHtml(st.date)}</div>
            </div>
            <strong style="font-family:var(--font-display);font-size:18px">${CONFIG.brand}</strong>
          </div>
        </div>
        <div style="display:flex;justify-content:center;gap:10px;margin-top:16px">
          <button class="btn-accent btn-sm" type="button" id="polDownload">下载 PNG »</button>
        </div>
      `,
    });
    h.el.querySelector('#polDownload').addEventListener('click', () => {
      const c = document.createElement('canvas'); c.width = 960; c.height = 760;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ECEFF3'; ctx.fillRect(0, 0, 960, 760);
      ctx.drawImage(comp, 48, 48, 864, 486);
      ctx.fillStyle = '#14181F'; ctx.font = 'bold 34px sans-serif'; ctx.fillText(st.title, 48, 636);
      ctx.font = '18px monospace'; ctx.fillStyle = 'rgba(20,24,31,.65)';
      ctx.fillText(`CS·2 / ${STYLE_LABELS[modeNow]} / ${st.date}`, 48, 678);
      ctx.fillStyle = '#14181F'; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(CONFIG.brand, 912, 666);
      const a = document.createElement('a');
      a.download = `cs2-${st.id}-${modeNow}.png`;
      a.href = c.toDataURL('image/png');
      a.click();
      toast(`已保存「${STYLE_LABELS[modeNow]}」拍立得 PNG`);
    });
    activePolaroid = h;
  });

  if (query?.get('negatives') === '1') window.setTimeout(launchNegatives, 80);

  const onKey = e => {
    if (e.target?.matches?.('input,textarea,select') || document.querySelector('.neg-modal')) return;
    if (e.key === 'ArrowRight') { idx = (idx + 1) % stills.length; syncVisual(); }
    if (e.key === 'ArrowLeft') { idx = (idx - 1 + stills.length) % stills.length; syncVisual(); }
  };
  window.addEventListener('keydown', onKey);
  syncVisual();

  return () => {
    activePolaroid?.close?.();
    activeNeg?.close?.();
    window.removeEventListener('keydown', onKey);
  };
}

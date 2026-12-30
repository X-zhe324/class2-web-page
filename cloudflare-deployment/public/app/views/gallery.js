/**
 * Visual Gallery — Uses Cycles PBR landmark stills + 10 cool-blue survey activity covers (NO cartoon SVGs!)
 * Downsampled offscreen Sobel contour filter (480×300, ~4ms, Claude P1-28 fix).
 */
import { CONFIG, resolveActivityCover } from '../config.js';
import { fetchActivities } from '../api.js';
import { openDialog, toast, escapeHtml } from '../ui/dialog.js';

export async function renderGalleryView(container, { navigate }) {
  const activities = await fetchActivities();
  const stills = [
    ...CONFIG.campuses.map(c => ({ title: `${c.num} ${c.name}`, date: '2026-09-01', src: c.still, loc: c.en })),
    ...activities.slice(0, 9).map(a => ({
      title: a.title,
      date: a.date || '—',
      src: resolveActivityCover(a, { warm: false }),
      loc: '活动档案',
    })),
  ];

  let idx = 0;
  let filter = 'raw';

  container.innerHTML = `
    <section class="gallery-view" aria-label="影像记录">
      <div class="gal-media-stage">
        <img class="gal-img" id="gImg" src="${stills[0].src}" alt="${escapeHtml(stills[0].title)}">
        <canvas class="gal-filter-canvas" id="gCanvas" hidden></canvas>
      </div>
      <div class="gal-vignette"></div>
      <svg class="gal-hud-ring hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <ellipse cx="720" cy="450" rx="540" ry="198" transform="rotate(-7 720 450)" fill="none" stroke="rgba(46,155,255,0.44)" stroke-width="0.9" stroke-dasharray="6 6"/>
        <ellipse cx="720" cy="450" rx="480" ry="164" transform="rotate(-7 720 450)" fill="none" stroke="rgba(186,208,232,0.22)" stroke-width="0.8"/>
        <circle cx="720" cy="450" r="210" fill="none" stroke="rgba(186,208,232,0.24)" stroke-width="0.8"/>
        <line x1="720" y1="420" x2="720" y2="480" stroke="#2E9BFF" stroke-width="0.9"/>
        <line x1="690" y1="450" x2="750" y2="450" stroke="#2E9BFF" stroke-width="0.9"/>
        <circle cx="1174" cy="376" r="4" fill="#F472B6"/>
      </svg>

      <div class="gal-head" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="gBackHome">← 返回总览</button>
        <span class="mono" style="font-size:10px;letter-spacing:.12em;opacity:.85">GALLERY // STILL FRAMES</span>
      </div>

      <div class="gal-bottom">
        <div class="gal-caption">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="tag-num" id="gNum">01</span>
            <span class="mono" style="font-size:10px;opacity:.78" id="gDate">${stills[0].date}</span>
          </div>
          <h2 id="gTitle">${escapeHtml(stills[0].title)}</h2>
        </div>

        <div class="gal-thumbs film-strip" id="gThumbs"></div>

        <div class="gal-controls">
          <button class="gal-filter-btn active" type="button" data-f="raw">原片</button>
          <button class="gal-filter-btn" type="button" data-f="duotone">冷蓝双调</button>
          <button class="gal-filter-btn" type="button" data-f="contour">等高线稿</button>
          <button class="gal-shutter" type="button" id="gShutter" title="拍立得导出" aria-label="拍立得导出">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/></svg>
          </button>
          <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="gSphereBtn">3D 照片球 ↗</button>
        </div>
      </div>
    </section>
  `;

  const imgEl = container.querySelector('#gImg');
  const canvas = container.querySelector('#gCanvas');

  const renderContourCanvas = () => {
    // Fast downsampled Sobel (480×300 ~4ms vs 576k pixels)
    const W = 480, H = 300;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imgEl, 0, 0, W, H);
    try {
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
          const isEdge = (gx * gx + gy * gy) > 520;
          const i = (y * W + x) * 4;
          o[i] = isEdge ? 30 : 237;
          o[i + 1] = isEdge ? 111 : 240;
          o[i + 2] = isEdge ? 235 : 243;
          o[i + 3] = 255;
        }
      }
      ctx.putImageData(out, 0, 0);
    } catch {
      ctx.fillStyle = '#EDF0F3'; ctx.fillRect(0, 0, W, H);
    }
  };

  const applyFilter = () => {
    container.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('active', b.dataset.f === filter));
    if (filter === 'contour') {
      imgEl.className = 'gal-img';
      canvas.hidden = false;
      if (imgEl.complete) renderContourCanvas();
    } else {
      canvas.hidden = true;
      imgEl.className = filter === 'duotone' ? 'gal-img duotone' : 'gal-img';
    }
  };

  const setIdx = i => {
    idx = (i + stills.length) % stills.length;
    const st = stills[idx];
    imgEl.onload = () => { if (filter === 'contour') renderContourCanvas(); };
    imgEl.src = st.src; imgEl.alt = st.title;
    container.querySelector('#gNum').textContent = String(idx + 1).padStart(2, '0');
    container.querySelector('#gDate').textContent = st.date;
    container.querySelector('#gTitle').textContent = st.title;
    container.querySelectorAll('.gal-thumb').forEach((b, k) => b.classList.toggle('active', k === idx));
  };

  const thumbs = container.querySelector('#gThumbs');
  thumbs.innerHTML = stills.map((s, i) => `<button type="button" class="gal-thumb ${i === 0 ? 'active' : ''}" data-i="${i}" title="${escapeHtml(s.title)}"><img src="${escapeHtml(s.src)}" alt="${escapeHtml(s.title)}" loading="lazy"></button>`).join('');
  thumbs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setIdx(Number(b.dataset.i))));

  container.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { filter = b.dataset.f; applyFilter(); }));
  container.querySelector('#gBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#gSphereBtn').addEventListener('click', () => navigate('/sphere'));

  container.querySelector('#gShutter').addEventListener('click', () => {
    const st = stills[idx];
    const h = openDialog({
      title: '拍立得即时成像',
      badge: 'STILL',
      content: `
        <div class="polaroid-card">
          <img src="${escapeHtml(st.src)}" alt="${escapeHtml(st.title)}">
          <div class="polaroid-meta">
            <div>
              <div style="font-weight:800;font-size:17px">${escapeHtml(st.title)}</div>
              <div class="mono" style="font-size:9px;opacity:.65;margin-top:2px">CS·2 / STILL / ${escapeHtml(st.date)}</div>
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
      try { ctx.drawImage(imgEl, 48, 48, 864, 540); } catch {}
      ctx.fillStyle = '#14181F'; ctx.font = 'bold 34px sans-serif'; ctx.fillText(st.title, 48, 650);
      ctx.font = '18px monospace'; ctx.fillStyle = 'rgba(20,24,31,.65)';
      ctx.fillText(`CS·2 / STILL / ${st.date}`, 48, 692);
      ctx.fillStyle = '#14181F'; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(CONFIG.brand, 912, 680);
      const a = document.createElement('a');
      a.download = `cs2-still-${String(idx + 1).padStart(2, '0')}.png`;
      a.href = c.toDataURL('image/png');
      a.click();
      toast('拍立得 PNG 已保存');
    });
  });

  const onKey = e => {
    if (e.target?.matches?.('input,textarea,select')) return;
    if (e.key === 'ArrowRight') setIdx(idx + 1);
    if (e.key === 'ArrowLeft') setIdx(idx - 1);
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}

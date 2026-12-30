import { CONFIG } from '../config.js';
import { fetchActivities } from '../api.js';
import { openDialog, toast, escapeHtml } from '../ui/dialog.js';

export async function renderGalleryView(container, { navigate }) {
  const activities = await fetchActivities();
  const stills = [
    ...CONFIG.campuses.map(c => ({ title: `${c.num} ${c.name} · ${c.en}`, date: '2026-09-01', src: c.still, loc: c.name })),
    ...activities
      .filter(a => a.cover && !String(a.cover).includes('undefined.svg'))
      .slice(0, 12)
      .map(a => ({ title: a.title, date: a.date || '—', src: a.cover, loc: '活动档案' })),
  ];

  let idx = 0;
  let filter = 'raw'; // 'raw' | 'duotone' | 'contour'

  container.innerHTML = `
    <section class="gallery-view" aria-label="影像记录">
      <div class="gal-media-stage">
        <img class="gal-img" id="gImg" src="${stills[0].src}" alt="${escapeHtml(stills[0].title)}">
        <canvas class="gal-filter-canvas" id="gCanvas" hidden></canvas>
      </div>
      <div class="gal-vignette"></div>
      <svg class="gal-hud-ring hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <ellipse cx="720" cy="450" rx="520" ry="190" transform="rotate(-8 720 450)" fill="none" stroke="rgba(46,155,255,0.48)" stroke-width="1.5" stroke-dasharray="10 8"/>
        <circle cx="720" cy="450" r="220" fill="none" stroke="rgba(186,208,232,0.28)"/>
        <line x1="720" y1="418" x2="720" y2="482" stroke="#2E9BFF" stroke-width="1.2"/>
        <line x1="688" y1="450" x2="752" y2="450" stroke="#2E9BFF" stroke-width="1.2"/>
        <circle cx="1142" cy="368" r="4" fill="#F472B6"/>
      </svg>

      <div class="gal-head" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="gBackHome">← 返回总览</button>
        <div class="section-badge"><span class="ico">◉</span>影像记录</div>
      </div>

      <div class="gal-bottom">
        <div class="gal-caption">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="tag-num" id="gNum">01</span>
            <span class="mono" style="font-size:10px;opacity:.75" id="gDate">${stills[0].date}</span>
          </div>
          <h2 id="gTitle">${escapeHtml(stills[0].title)}</h2>
        </div>

        <div class="gal-thumbs" id="gThumbs"></div>

        <div class="gal-controls">
          <button class="gal-filter-btn active" type="button" data-f="raw">原片</button>
          <button class="gal-filter-btn" type="button" data-f="duotone">青色双调</button>
          <button class="gal-filter-btn" type="button" data-f="contour">等高线稿</button>
          <button class="gal-shutter" type="button" id="gShutter" title="即时成像 · 拍立得导出" aria-label="生成拍立得照片">◎</button>
          <button class="btn-outline btn-sm" type="button" id="gSphereBtn" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.3)">空间底片 ↗</button>
        </div>
      </div>
    </section>
  `;

  const imgEl = container.querySelector('#gImg');
  const canvas = container.querySelector('#gCanvas');

  const renderContourCanvas = () => {
    const W = Math.min(960, window.innerWidth), H = Math.min(600, window.innerHeight);
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(imgEl, 0, 0, W, H);
    try {
      const id = ctx.getImageData(0, 0, W, H);
      const d = id.data;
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
          const mag = Math.hypot(gx, gy);
          const i = (y * W + x) * 4;
          const isEdge = mag > 26;
          o[i] = isEdge ? 30 : 237;
          o[i + 1] = isEdge ? 111 : 240;
          o[i + 2] = isEdge ? 235 : 243;
          o[i + 3] = 255;
        }
      }
      ctx.putImageData(out, 0, 0);
    } catch {
      ctx.fillStyle = '#EFEFED'; ctx.fillRect(0, 0, W, H);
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
  thumbs.innerHTML = stills.map((s, i) => `<button type="button" class="gal-thumb ${i === 0 ? 'active' : ''}" data-i="${i}" title="${escapeHtml(s.title)}"><img src="${escapeHtml(s.src)}" alt="${escapeHtml(s.title)}"></button>`).join('');
  thumbs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setIdx(Number(b.dataset.i))));

  container.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { filter = b.dataset.f; applyFilter(); }));
  container.querySelector('#gBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#gSphereBtn').addEventListener('click', () => navigate('/sphere'));

  // Shutter -> Polaroid Instant Print PNG download
  container.querySelector('#gShutter').addEventListener('click', () => {
    const st = stills[idx];
    const h = openDialog({
      title: '即时成像 — 拍立得卡片',
      badge: 'STILL',
      content: `
        <div class="polaroid-card">
          <img src="${escapeHtml(st.src)}" alt="${escapeHtml(st.title)}">
          <div class="polaroid-meta">
            <div>
              <div style="font-weight:800;font-size:17px">${escapeHtml(st.title)}</div>
              <div class="mono" style="font-size:9px;opacity:.65;margin-top:2px">FIELD NOTES / STILL / ${escapeHtml(st.date)}</div>
            </div>
            <strong style="font-family:var(--font-display);font-size:18px">${CONFIG.brand}</strong>
          </div>
        </div>
        <div style="display:flex;justify-content:center;gap:10px;margin-top:16px">
          <button class="btn-accent btn-sm" type="button" id="polDownload">下载 PNG 拍立得 »</button>
        </div>
      `,
    });
    h.el.querySelector('#polDownload').addEventListener('click', () => {
      const c = document.createElement('canvas'); c.width = 960; c.height = 760;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#F1EAD7'; ctx.fillRect(0, 0, 960, 760);
      ctx.fillStyle = '#16181B';
      try { ctx.drawImage(imgEl, 48, 48, 864, 540); } catch {}
      ctx.font = 'bold 34px sans-serif'; ctx.fillText(st.title, 48, 650);
      ctx.font = '18px monospace'; ctx.fillStyle = 'rgba(22,24,27,.65)';
      ctx.fillText(`FIELD NOTES / STILL / ${st.date}`, 48, 692);
      ctx.fillStyle = '#16181B'; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'right';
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

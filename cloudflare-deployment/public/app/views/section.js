/**
 * Isometric 3D Terrain Time Cross-Section (borderless canvas, dark charcoal contour block + 45° hatched #1E6FEB slice)
 */
import { fetchActivities } from '../api.js';
import { CONFIG } from '../config.js';
import { store, subscribe } from '../store.js';
import { toast } from '../ui/dialog.js';

const TOTAL_DAYS = 127;

export async function renderSectionView(container, { navigate }) {
  const activities = await fetchActivities();
  const baseDate = new Date('2026-09-01T00:00:00Z');
  const bins = new Array(TOTAL_DAYS).fill(0);
  const byDay = Array.from({ length: TOTAL_DAYS }, () => []);

  activities.forEach(a => {
    const d = new Date(`${a.date}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return;
    let idx = Math.floor((d - baseDate) / 86400000);
    if (idx < 0 || idx >= TOTAL_DAYS) idx = Math.abs(idx) % TOTAL_DAYS;
    bins[idx] += 1;
    byDay[idx].push(a);
  });

  const density = bins.map((_, i) => {
    let sum = 0;
    for (let k = -4; k <= 4; k++) {
      const j = i + k;
      if (j >= 0 && j < TOTAL_DAYS) sum += bins[j] * (1 - Math.abs(k) / 5);
    }
    return sum;
  });
  const maxD = Math.max(1, ...density);

  let day = 64;
  let viewMode = 'iso';

  container.innerHTML = `
    <section class="section-view dot-grid" aria-label="时间剖面">
      <div class="section-left">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
          <button class="btn-outline btn-sm" type="button" id="secBackHome">← 返回总览</button>
          <span class="mono" style="font-size:10px;color:var(--ink-soft)">SECTION</span>
        </div>
        <div class="section-counter"><b id="secDayText">064</b><span> / ${TOTAL_DAYS}</span></div>
        <div class="mono" style="font-size:10px;color:var(--ink-soft)" id="secDateLabel">2026-11-04 · 轴测地形切片</div>

        <div class="section-modes">
          <button class="btn-dark btn-sm" type="button" data-mode="iso">轴测</button>
          <button class="btn-outline btn-sm" type="button" data-mode="front">平视</button>
          <button class="btn-outline btn-sm" type="button" data-mode="top">俯视</button>
        </div>

        <label class="mono" style="display:block;font-size:10px;margin:14px 0 6px" for="secSlider">剖面位置 SLICE</label>
        <input class="section-slider" id="secSlider" type="range" min="1" max="${TOTAL_DAYS}" value="${day}">

        <p id="secDaySummary" class="section-summary"></p>

        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn-accent btn-sm" type="button" id="secExportBtn">导出海报 (PNG) »</button>
          <button class="btn-outline btn-sm" type="button" id="secBackBtn">返回全线图</button>
        </div>
      </div>

      <div class="section-canvas-borderless">
        <canvas id="secCanvas" width="1020" height="520"></canvas>
      </div>
    </section>
  `;

  const canvas = container.querySelector('#secCanvas');
  const ctx = canvas.getContext('2d');

  // Create crisp 45° diagonal hatch pattern for the active USTC blue cross-section cut
  const hatchCanvas = document.createElement('canvas');
  hatchCanvas.width = 12; hatchCanvas.height = 12;
  const hctx = hatchCanvas.getContext('2d');
  hctx.fillStyle = '#1E6FEB';
  hctx.fillRect(0, 0, 12, 12);
  hctx.strokeStyle = 'rgba(255,255,255,0.28)';
  hctx.lineWidth = 1.6;
  hctx.beginPath();
  hctx.moveTo(-2, 10); hctx.lineTo(10, -2);
  hctx.moveTo(2, 14); hctx.lineTo(14, 2);
  hctx.stroke();
  const hatchPat = ctx.createPattern(hatchCanvas, 'repeat');

  const draw = () => {
    const W = canvas.width, H = canvas.height;
    const isDark = store.settings.theme === 'dark';
    ctx.clearRect(0, 0, W, H);

    // Projected survey base grid (borderless, floats directly on dot-grid)
    const padL = 70, padR = 160, baseY = H - 72;
    const spanW = W - padL - padR;
    const layers = viewMode === 'iso' ? 14 : (viewMode === 'top' ? 8 : 1);
    const stepX = viewMode === 'iso' ? 10 : 0;
    const stepY = viewMode === 'iso' ? -11 : (viewMode === 'top' ? -30 : 0);

    // Bottom isometric ground grid
    ctx.strokeStyle = isDark ? 'rgba(148,178,212,0.14)' : 'rgba(42,72,110,0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const gx = padL + (i / 10) * spanW;
      ctx.beginPath();
      ctx.moveTo(gx, baseY + 14);
      ctx.lineTo(gx + stepX * layers, baseY + 14 + stepY * layers);
      ctx.stroke();
    }
    for (let l = 0; l <= layers; l += 2) {
      ctx.beginPath();
      ctx.moveTo(padL + stepX * l, baseY + 14 + stepY * l);
      ctx.lineTo(padL + spanW + stepX * l, baseY + 14 + stepY * l);
      ctx.stroke();
    }

    // Back-to-front sculpted dark charcoal contour strata
    const sliceLayer = Math.round(((day - 1) / (TOTAL_DAYS - 1)) * (layers - 1));
    for (let layer = layers - 1; layer >= 0; layer--) {
      const ox = layer * stepX;
      const oy = layer * stepY;
      const isActive = layer === sliceLayer || (viewMode === 'front' && layer === 0);
      const ridgeBoost = 0.72 + 0.28 * Math.sin(layer * 0.55 + 0.6);

      ctx.beginPath();
      ctx.moveTo(padL + ox, baseY + oy);
      for (let i = 0; i < TOTAL_DAYS; i++) {
        const x = padL + (i / (TOTAL_DAYS - 1)) * spanW + ox;
        const hScale = viewMode === 'top' ? 0.24 : 0.78;
        const elev = (density[i] / maxD) * (H - 180) * hScale * ridgeBoost;
        ctx.lineTo(x, baseY - elev + oy);
      }
      ctx.lineTo(padL + spanW + ox, baseY + oy);
      ctx.closePath();

      if (isActive) {
        ctx.fillStyle = hatchPat || '#1E6FEB';
        ctx.fill();
        ctx.strokeStyle = isDark ? '#2E9BFF' : '#14181F';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else {
        const shade = isDark ? 0.26 + (layers - layer) * 0.03 : 0.14 + (layers - layer) * 0.04;
        ctx.fillStyle = isDark ? `rgba(24,33,46,${Math.min(0.88, shade)})` : `rgba(19,23,30,${Math.min(0.86, shade)})`;
        ctx.fill();
        ctx.strokeStyle = isDark ? 'rgba(148,178,212,0.22)' : 'rgba(237,240,243,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Precision active vertical cursor line
    const sx = padL + ((day - 1) / (TOTAL_DAYS - 1)) * spanW;
    ctx.strokeStyle = isDark ? '#2E9BFF' : '#14181F';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(sx, 28); ctx.lineTo(sx, baseY + 12); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#14181F';
    ctx.fillRect(sx - 38, 12, 76, 22);
    ctx.fillStyle = '#2E9BFF';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${String(day).padStart(3, '0')}`, sx, 27);

    // Axis metadata
    ctx.fillStyle = isDark ? 'rgba(233,238,245,0.68)' : 'rgba(20,24,31,0.68)';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left'; ctx.fillText(`${CONFIG.brand} // 2026-09-01`, padL, H - 24);
    ctx.textAlign = 'right'; ctx.fillText(`ACTIVITIES: ${activities.length} · ${viewMode.toUpperCase()}`, padL + spanW, H - 24);

    container.querySelector('#secDayText').textContent = String(day).padStart(3, '0');
    const curDate = new Date(baseDate.getTime() + (day - 1) * 86400000).toISOString().slice(0, 10);
    container.querySelector('#secDateLabel').textContent = `${curDate} · ${viewMode.toUpperCase()} 地形切片`;
    const nearby = byDay[day - 1] || [];
    container.querySelector('#secDaySummary').textContent = nearby.length
      ? `当日记录 ${nearby.length} 项活动：${nearby.map(a => a.title).join('、')}`
      : '当日无直接记录，滑动标尺可观察相邻活动波峰断面。';
  };

  container.querySelector('#secSlider').addEventListener('input', e => {
    day = Number(e.target.value);
    draw();
  });
  container.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      viewMode = btn.dataset.mode;
      container.querySelectorAll('[data-mode]').forEach(b => {
        b.className = b === btn ? 'btn-dark btn-sm' : 'btn-outline btn-sm';
      });
      draw();
    });
  });
  container.querySelector('#secExportBtn').addEventListener('click', () => {
    const a = document.createElement('a');
    a.download = `cs2-section-day-${String(day).padStart(3, '0')}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    toast('已导出时间剖面 PNG 海报');
  });
  container.querySelector('#secBackBtn').addEventListener('click', () => navigate('/route'));
  container.querySelector('#secBackHome').addEventListener('click', () => navigate('/home'));

  const unsub = subscribe(ev => { if (ev === 'settings') draw(); });
  draw();
  return () => unsub();
}

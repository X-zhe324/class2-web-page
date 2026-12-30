import { fetchActivities } from '../api.js';
import { CONFIG } from '../config.js';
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

  // Smoothed elevation density profile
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
  let viewMode = 'iso'; // 'iso' | 'front' | 'top'

  container.innerHTML = `
    <section class="section-view dot-grid" aria-label="时间剖面">
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
          <button class="btn-outline btn-sm" type="button" id="secBackHome">← 返回总览</button>
          <div class="section-badge"><span class="ico">▲</span>时间剖面</div>
        </div>
        <div class="section-counter"><span id="secDayText" style="font-size:1em;color:var(--ink)">064</span><span> / ${TOTAL_DAYS}</span></div>
        <div class="mono" style="font-size:10px;color:var(--ink-soft)" id="secDateLabel">2026-11-04 · 活动密度切片</div>

        <div class="section-modes">
          <button class="btn-dark btn-sm" type="button" data-mode="iso">轴测</button>
          <button class="btn-outline btn-sm" type="button" data-mode="front">平视</button>
          <button class="btn-outline btn-sm" type="button" data-mode="top">俯视</button>
        </div>

        <label class="mono" style="display:block;font-size:10px;margin:14px 0 6px" for="secSlider">剖面位置 SLICE</label>
        <input class="section-slider" id="secSlider" type="range" min="1" max="${TOTAL_DAYS}" value="${day}">

        <p id="secDaySummary" style="margin:14px 0 20px;font-size:13px;line-height:1.75;color:var(--ink-soft)"></p>

        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn-accent btn-sm" type="button" id="secExportBtn">▤ 印成海报 (PNG) »</button>
          <button class="btn-outline btn-sm" type="button" id="secBackBtn">返回全线图</button>
        </div>
      </div>

      <div class="section-canvas-wrap">
        <canvas id="secCanvas" width="960" height="440"></canvas>
      </div>
    </section>
  `;

  const canvas = container.querySelector('#secCanvas');
  const ctx = canvas.getContext('2d');

  const draw = () => {
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#F6F6F4'; ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(22,24,27,0.08)'; ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, H - 30); ctx.stroke(); }
    for (let y = 40; y < H - 30; y += 50) { ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(W - 30, y); ctx.stroke(); }

    const padL = 56, padR = 56, padB = 56, padT = 56;
    const chartW = W - padL - padR, chartH = H - padT - padB;
    const depthLayers = viewMode === 'iso' ? 12 : (viewMode === 'top' ? 6 : 1);

    for (let layer = depthLayers - 1; layer >= 0; layer--) {
      const ox = viewMode === 'iso' ? layer * 9 : 0;
      const oy = viewMode === 'iso' ? -layer * 8 : (viewMode === 'top' ? -layer * 34 : 0);
      const isFront = layer === 0;
      ctx.beginPath();
      ctx.moveTo(padL + ox, H - padB + oy);
      for (let i = 0; i < TOTAL_DAYS; i++) {
        const x = padL + (i / (TOTAL_DAYS - 1)) * chartW + ox;
        const hScale = viewMode === 'top' ? 0.25 : 1;
        const y = H - padB - (density[i] / maxD) * chartH * 0.78 * hScale + oy;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(padL + chartW + ox, H - padB + oy);
      ctx.closePath();
      if (isFront) {
        ctx.fillStyle = '#1E6FEB';
        ctx.fill();
        ctx.strokeStyle = '#14181F';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(30,58,95,${0.06 + (depthLayers - layer) * 0.025})`;
        ctx.fill();
        ctx.strokeStyle = 'rgba(42,72,110,0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Active slice indicator line
    const sx = padL + ((day - 1) / (TOTAL_DAYS - 1)) * chartW;
    ctx.strokeStyle = '#14181F'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(sx, 24); ctx.lineTo(sx, H - 36); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#14181F';
    ctx.fillRect(sx - 34, 16, 68, 22);
    ctx.fillStyle = '#2E9BFF';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${String(day).padStart(3, '0')}`, sx, 31);

    // Axis footer labels
    ctx.fillStyle = '#16181B';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left'; ctx.fillText(`${CONFIG.brand} // 2026-09-01`, padL, H - 18);
    ctx.textAlign = 'right'; ctx.fillText(`ACTIVITIES: ${activities.length}`, W - padR, H - 18);

    // Update UI readouts
    container.querySelector('#secDayText').textContent = String(day).padStart(3, '0');
    const curDate = new Date(baseDate.getTime() + (day - 1) * 86400000).toISOString().slice(0, 10);
    container.querySelector('#secDateLabel').textContent = `${curDate} · 视角：${viewMode.toUpperCase()}`;
    const nearby = byDay[day - 1] || [];
    container.querySelector('#secDaySummary').textContent = nearby.length
      ? `当日记录 ${nearby.length} 项活动：${nearby.map(a => a.title).join('、')}`
      : '当日无直接记录，滑动标尺可查看相邻活动密度波峰。';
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

  draw();
}

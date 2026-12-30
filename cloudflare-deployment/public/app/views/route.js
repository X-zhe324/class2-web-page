import { CONFIG, getActivityCampus } from '../config.js';
import { fetchActivities } from '../api.js';

export async function renderRouteView(container, { navigate }) {
  const activities = await fetchActivities();
  const counts = { east: 0, west: 0, gaoxin: 0 };
  activities.forEach(a => {
    const c = getActivityCampus(a);
    counts[c] = (counts[c] || 0) + 1;
  });

  container.innerHTML = `
    <section class="route-view dot-grid" aria-label="校园全线图">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div class="section-badge"><span class="ico">◎</span>校园全线图</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-outline btn-sm" type="button" data-go="/section">时间剖面 ↗</button>
          <button class="btn-dark btn-sm" type="button" data-go="/home">返回首页</button>
        </div>
      </div>

      <div class="route-stage">
        <img src="/assets/renders/campus-route-map.webp" srcset="/assets/renders/campus-route-map.webp 1x, /assets/renders/campus-route-map@2x.webp 2x" alt="三校区校车环线俯视地形沙盘">
        <svg class="route-overlay hud-layer" viewBox="0 0 1200 675" preserveAspectRatio="none" aria-hidden="true">
          <path d="M240 210 Q 430 480, 560 420 T 880 230" fill="none" stroke="#FFE500" stroke-width="5" stroke-dasharray="14 10" opacity="0.9"/>
          <circle cx="240" cy="210" r="14" fill="none" stroke="#16181B" stroke-width="2"/>
          <circle cx="560" cy="420" r="14" fill="none" stroke="#16181B" stroke-width="2"/>
          <circle cx="880" cy="230" r="14" fill="none" stroke="#16181B" stroke-width="2"/>
        </svg>
        ${CONFIG.campuses.map(c => `
          <button class="route-pin" type="button" data-campus="${c.id}" style="left:${c.mapPos.left};top:${c.mapPos.top}">
            <span class="tag-num">${c.num}</span>
            <span>${c.name}</span>
            <span class="mono" style="font-size:10px;opacity:.7">${counts[c.id] || 0} 项</span>
          </button>
        `).join('')}
      </div>

      <div class="route-footer">
        <div class="mono" style="font-size:11px;color:var(--ink-soft)">TOTAL ${activities.length} ACTIVITIES · CLICK A STATION TO FILTER ARCHIVE</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${CONFIG.campuses.map(c => `<button class="btn-outline btn-sm" type="button" data-campus="${c.id}"><span class="tag-num">${c.num}</span> ${c.name}（${counts[c.id] || 0}）</button>`).join('')}
        </div>
      </div>
    </section>
  `;

  container.querySelectorAll('[data-campus]').forEach(el => {
    el.addEventListener('click', () => navigate(`/archive?campus=${el.dataset.campus}`));
  });
  container.querySelectorAll('[data-go]').forEach(el => {
    el.addEventListener('click', () => navigate(el.dataset.go));
  });
}

import { CONFIG, getActivityCampus } from '../config.js';
import { fetchActivities } from '../api.js';

export async function renderRouteView(container, { navigate }) {
  const activities = await fetchActivities();
  const counts = { northgate: 0, ruziniu: 0, yexihu: 0 };
  activities.forEach(a => {
    const c = getActivityCampus(a);
    counts[c] = (counts[c] || 0) + 1;
  });

  container.innerHTML = `
    <section class="route-view dot-grid" aria-label="校园全线图">
      <div class="route-top-bar">
        <div class="section-badge"><span class="ico">01</span>校园全线地形图</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-outline btn-sm" type="button" data-go="/section">时间剖面 ↗</button>
          <button class="btn-dark btn-sm" type="button" data-go="/home">← 返回总览</button>
        </div>
      </div>

      <div class="route-stage-borderless">
        <img src="/assets/renders/campus-route-map.webp" srcset="/assets/renders/campus-route-map.webp 1x, /assets/renders/campus-route-map@2x.webp 2x" alt="三地标等高线地形沙盘">
        <svg class="route-overlay hud-layer" viewBox="0 0 1200 675" preserveAspectRatio="none" aria-hidden="true">
          <!-- Dual-rail track: charcoal rail + bright USTC blue center dashed line -->
          <path d="M264 236 Q 460 470, 600 442 T 936 244" fill="none" stroke="#14181F" stroke-width="6" opacity="0.82"/>
          <path d="M264 236 Q 460 470, 600 442 T 936 244" fill="none" stroke="#2E9BFF" stroke-width="2.2" stroke-dasharray="10 7"/>
          <circle cx="264" cy="236" r="7" fill="#F472B6" stroke="#14181F" stroke-width="2"/>
          <circle cx="600" cy="442" r="7" fill="#1E6FEB" stroke="#FFFFFF" stroke-width="2"/>
          <circle cx="936" cy="244" r="7" fill="#2E9BFF" stroke="#14181F" stroke-width="2"/>
        </svg>
        ${CONFIG.campuses.map(c => `
          <button class="route-pin-stem" type="button" data-campus="${c.id}" style="left:${c.mapPos.left};top:${c.mapPos.top}">
            <span class="rp-badge"><b>${c.num}</b><span>${c.shortName}</span><small>${counts[c.id] || 0}</small></span>
            <i class="rp-leader" aria-hidden="true"></i>
          </button>
        `).join('')}
      </div>

      <div class="route-footer">
        <div class="mono" style="font-size:10.5px;color:var(--ink-soft)">TOTAL ${activities.length} ACTIVITIES · EAST NORTH GATE → RUZINIU LAWN → WEST YEXI LAKE</div>
        <div class="route-footer-btns">
          ${CONFIG.campuses.map(c => `<button class="btn-outline btn-sm" type="button" data-campus="${c.id}"><span class="tag-num">${c.num}</span> ${c.shortName}（${counts[c.id] || 0}）</button>`).join('')}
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

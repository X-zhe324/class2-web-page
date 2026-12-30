import { CONFIG } from '../config.js';
import { playTick } from '../store.js';

function polar(r, deg) {
  const rad = (deg - 90) * Math.PI / 180;
  return [r * Math.cos(rad), r * Math.sin(rad)];
}
function sectorPath(rIn, rOut, a0, a1) {
  const [x1, y1] = polar(rOut, a0), [x2, y2] = polar(rOut, a1);
  const [x3, y3] = polar(rIn, a1), [x4, y4] = polar(rIn, a0);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOut} ${rOut} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rIn} ${rIn} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
}

export function renderNavView(container, { navigate }) {
  const items = CONFIG.navItems;
  let activeIdx = 0;

  container.innerHTML = `
    <section class="nav-view dot-grid-dark" aria-label="栏目导航转盘">
      <div class="nav-head">
        <span class="tag-num">NAV</span>
        <strong style="font-size:17px;letter-spacing:.08em">栏目导航</strong>
        <span class="mono" style="font-size:10px;opacity:.6">| ENDFIELD BLUE</span>
      </div>

      <div class="nav-wheel-wrap">
        <div class="nav-wheel">
          <svg class="dial" id="v2NavDial" viewBox="-260 -260 520 520" role="menu" aria-label="径向栏目转盘"></svg>
          <button class="nav-center" type="button" id="v2NavCenter">
            <img class="nav-center-map" src="/assets/renders/campus-route-map.webp" alt="">
            <span class="c-kicker" id="v2NavIdx">01 / CS·2</span>
            <h3 id="v2NavTitle">${items[0].label}</h3>
            <span class="c-en" id="v2NavEn">${items[0].short}</span>
          </button>
        </div>
      </div>

      <div class="nav-mobile-grid" id="v2NavMobile"></div>

      <div class="nav-sub-dock" aria-label="HUD 扩展子视图">
        ${CONFIG.subNavItems.map(s => `<button type="button" class="nav-sub-chip" data-go="${s.route}">${s.label} · ${s.en}</button>`).join('')}
      </div>

      <div class="nav-foot">
        <span>${CONFIG.brand} // ${CONFIG.portalBrand} · ${CONFIG.unofficialNotice}</span>
        <span><span class="keycap">←</span> <span class="keycap">↑</span> <span class="keycap">↓</span> <span class="keycap">→</span> 选择 &nbsp; <span class="keycap">Enter</span> 确认 &nbsp; <span class="keycap">Esc</span> 返回</span>
      </div>
    </section>
  `;

  const svg = container.querySelector('#v2NavDial');
  const mGrid = container.querySelector('#v2NavMobile');

  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = i * 5;
    const [x1, y1] = polar(i % 6 === 0 ? 114 : 119, a);
    const [x2, y2] = polar(126, a);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(186,208,232,${i % 6 === 0 ? 0.68 : 0.22})" stroke-width="${i % 6 === 0 ? 1.8 : 1}"/>`;
  }).join('');

  const sectors = items.map((it, i) => {
    const mid = i * 60 + 30;
    const [lx, ly] = polar(184, mid);
    return `<g class="nav-sector ${i === 0 ? 'active' : ''}" data-idx="${i}" role="menuitem">
      <path class="plate" d="${sectorPath(134, 236, mid - 26, mid + 26)}"/>
      <text x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700">${it.label}</text>
      <text class="sub" x="${lx.toFixed(1)}" y="${(ly + 14).toFixed(1)}" text-anchor="middle">${it.short}</text>
    </g>`;
  }).join('');

  svg.innerHTML = `
    <circle cx="0" cy="0" r="248" fill="none" stroke="rgba(186,208,232,.14)" stroke-dasharray="4 6"/>
    <circle cx="0" cy="0" r="129" fill="none" stroke="rgba(46,155,255,.42)"/>
    ${ticks}
    <g id="v2NavPointer"><polygon points="0,-131 -7,-115 7,-115" fill="#2E9BFF"/></g>
    ${sectors}
  `;

  mGrid.innerHTML = items.map((it, i) => `
    <button type="button" class="nav-m-tile ${i === 0 ? 'active' : ''}" data-idx="${i}">
      <strong>${it.label}</strong><small>${it.en}</small>
    </button>
  `).join('');

  const setIdx = i => {
    activeIdx = (i + items.length) % items.length;
    const it = items[activeIdx];
    svg.querySelectorAll('.nav-sector').forEach((g, idx) => g.classList.toggle('active', idx === activeIdx));
    mGrid.querySelectorAll('.nav-m-tile').forEach((b, idx) => b.classList.toggle('active', idx === activeIdx));
    const ptr = svg.querySelector('#v2NavPointer');
    if (ptr) ptr.style.transform = `rotate(${activeIdx * 60 + 30}deg)`;
    container.querySelector('#v2NavIdx').textContent = `0${activeIdx + 1} / CS·2`;
    container.querySelector('#v2NavTitle').textContent = it.label;
    container.querySelector('#v2NavEn').textContent = it.short;
  };

  svg.querySelectorAll('.nav-sector').forEach(g => {
    g.addEventListener('pointerenter', () => { setIdx(Number(g.dataset.idx)); playTick(860, 0.02); });
    g.addEventListener('click', () => { playTick(1100); navigate(items[Number(g.dataset.idx)].route); });
  });
  mGrid.querySelectorAll('.nav-m-tile').forEach(b => {
    b.addEventListener('click', () => { playTick(1100); navigate(items[Number(b.dataset.idx)].route); });
  });
  container.querySelector('#v2NavCenter').addEventListener('click', () => navigate(items[activeIdx].route));
  container.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => navigate(b.dataset.go)));

  const onKey = e => {
    if (e.target?.matches?.('input,textarea,select')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { setIdx(activeIdx + 1); playTick(820, 0.02); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { setIdx(activeIdx - 1); playTick(820, 0.02); }
    else if (e.key === 'Enter') { navigate(items[activeIdx].route); }
  };
  const onWheel = e => setIdx(activeIdx + (e.deltaY > 0 ? 1 : -1));
  window.addEventListener('keydown', onKey);
  container.addEventListener('wheel', onWheel, { passive: true });
  setIdx(0);

  return () => {
    window.removeEventListener('keydown', onKey);
    container.removeEventListener('wheel', onWheel);
  };
}

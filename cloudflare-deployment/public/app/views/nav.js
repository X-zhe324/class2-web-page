/**
 * Fullscreen Tactical Radial Navigation Dial (topbar hidden via body.is-nav-open)
 * Features counter-rotating 360° compass tick ring, 8px radial sector extrude & crisp custom SVG icons.
 */
import { CONFIG } from '../config.js';
import { store, playTick } from '../store.js';
import { getGsap } from '../kinetics.js';

function polar(r, deg) {
  const rad = (deg - 90) * Math.PI / 180;
  return [r * Math.cos(rad), r * Math.sin(rad)];
}
function sectorPath(rIn, rOut, a0, a1) {
  const [x1, y1] = polar(rOut, a0), [x2, y2] = polar(rOut, a1);
  const [x3, y3] = polar(rIn, a1), [x4, y4] = polar(rIn, a0);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rOut} ${rOut} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} A ${rIn} ${rIn} 0 0 0 ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
}

function sectorIcon(name, cx, cy) {
  const paths = {
    overview: `<circle cx="0" cy="0" r="8"/><path d="M-11 0h22M0-11v22"/>`,
    memories: `<rect x="-8" y="-6" width="16" height="12" rx="1"/><circle cx="0" cy="0" r="3"/>`,
    community: `<circle cx="-4" cy="-3" r="3.5"/><circle cx="5" cy="-2" r="2.8"/><path d="M-10 7c0-3 2.7-5 6-5s6 2 6 5"/>`,
    bulletin: `<path d="M-8-7h16v14H-8zM-4-2h8M-4 3h5"/>`,
    games: `<rect x="-9" y="-5" width="18" height="10" rx="4"/><path d="M-5 0h4M-3-2v4M4-1h1M6 1h1"/>`,
    terminal: `<path d="M-7-4l4 4-4 4M1 5h6"/>`,
  };
  return `<g transform="translate(${cx.toFixed(1)},${(cy - 18).toFixed(1)})" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">${paths[name] || paths.overview}</g>`;
}

export function renderNavView(container, { navigate }) {
  const items = CONFIG.navItems;
  let activeIdx = 0;

  container.innerHTML = `
    <section class="nav-view dot-grid-dark" aria-label="全屏径向栏目转盘">
      <div class="nav-head">
        <span class="tag-num">NAV</span>
        <strong style="font-size:17px;letter-spacing:.08em">栏目导航转盘</strong>
        <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="v2NavClose" style="margin-left:auto">返回 [Esc]</button>
      </div>

      <div class="nav-wheel-wrap">
        <div class="nav-wheel">
          <svg class="dial" id="v2NavDial" viewBox="-290 -290 580 580" role="menu" aria-label="径向栏目转盘"></svg>
          <button class="nav-center" type="button" id="v2NavCenter">
            <img class="nav-center-map" src="/assets/renders/campus-route-map.webp" alt="">
            <span class="c-kicker" id="v2NavIdx">01 / CS·2</span>
            <h3 id="v2NavTitle">${items[0].label}</h3>
            <span class="c-en" id="v2NavEn">${items[0].short}</span>
          </button>
        </div>
      </div>

      <div class="nav-mobile-grid" id="v2NavMobile"></div>

      <div class="nav-sub-dock" aria-label="测绘与分支子视图">
        ${CONFIG.subNavItems.map(s => `<button type="button" class="nav-sub-chip" data-go="${s.route}">${s.label} · ${s.en}</button>`).join('')}
      </div>

      <div class="nav-foot">
        <span>${CONFIG.brand} // ${CONFIG.portalBrand}</span>
        <span><span class="keycap">←</span> <span class="keycap">→</span> 选择 &nbsp; <span class="keycap">Enter</span> 确认 &nbsp; <span class="keycap">Esc</span> 关闭</span>
      </div>
    </section>
  `;

  const svg = container.querySelector('#v2NavDial');
  const mGrid = container.querySelector('#v2NavMobile');

  const outerTicks = Array.from({ length: 120 }, (_, i) => {
    const a = i * 3;
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    const [x1, y1] = polar(major ? 250 : (mid ? 256 : 260), a);
    const [x2, y2] = polar(268, a);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(186,208,232,${major ? 0.72 : (mid ? 0.42 : 0.18)})" stroke-width="${major ? 1.4 : 0.8}"/>`;
  }).join('');

  const innerTicks = Array.from({ length: 72 }, (_, i) => {
    const a = i * 5;
    const [x1, y1] = polar(i % 6 === 0 ? 114 : 119, a);
    const [x2, y2] = polar(126, a);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(186,208,232,${i % 6 === 0 ? 0.68 : 0.2})" stroke-width="${i % 6 === 0 ? 1.3 : 0.8}"/>`;
  }).join('');

  const sectors = items.map((it, i) => {
    const mid = i * 60 + 30;
    const [lx, ly] = polar(188, mid);
    const [ux, uy] = polar(1, mid);
    return `<g class="nav-sector ${i === 0 ? 'active' : ''}" data-idx="${i}" data-ux="${ux.toFixed(4)}" data-uy="${uy.toFixed(4)}" role="menuitem">
      <path class="plate" d="${sectorPath(136, 240, mid - 26, mid + 26)}"/>
      ${sectorIcon(it.icon, lx, ly)}
      <text x="${lx.toFixed(1)}" y="${(ly + 10).toFixed(1)}" text-anchor="middle" font-size="13.5" font-weight="700">${it.label}</text>
      <text class="sub" x="${lx.toFixed(1)}" y="${(ly + 24).toFixed(1)}" text-anchor="middle">${it.short}</text>
    </g>`;
  }).join('');

  svg.innerHTML = `
    <g id="v2NavOuterRing" style="transition:transform 420ms cubic-bezier(0.22,1,0.36,1)">
      <circle cx="0" cy="0" r="274" fill="none" stroke="rgba(186,208,232,0.14)" stroke-width="0.8"/>
      ${outerTicks}
    </g>
    <circle cx="0" cy="0" r="129" fill="none" stroke="rgba(46,155,255,.52)" stroke-width="1"/>
    ${innerTicks}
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
    const gsap = getGsap();
    svg.querySelectorAll('.nav-sector').forEach((g, idx) => {
      const on = idx === activeIdx;
      g.classList.toggle('active', on);
      const tx = on && !store.settings.reducedMotion ? Number(g.dataset.ux) * 9 : 0;
      const ty = on && !store.settings.reducedMotion ? Number(g.dataset.uy) * 9 : 0;
      if (gsap) gsap.to(g, { x: tx, y: ty, duration: 0.34, ease: on ? 'back.out(1.6)' : 'power2.out', overwrite: 'auto' });
      else g.style.transform = on ? `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)` : 'none';
    });
    mGrid.querySelectorAll('.nav-m-tile').forEach((b, idx) => b.classList.toggle('active', idx === activeIdx));
    const ptr = svg.querySelector('#v2NavPointer');
    const outer = svg.querySelector('#v2NavOuterRing');
    if (ptr) {
      if (gsap) gsap.to(ptr, { rotation: activeIdx * 60 + 30, transformOrigin: '0 0', duration: 0.38, ease: 'back.out(1.3)', overwrite: 'auto' });
      else ptr.style.transform = `rotate(${activeIdx * 60 + 30}deg)`;
    }
    if (outer && !store.settings.reducedMotion) {
      if (gsap) gsap.to(outer, { rotation: -activeIdx * 24, transformOrigin: '0 0', duration: 0.52, ease: 'power3.out', overwrite: 'auto' });
      else outer.style.transform = `rotate(${-activeIdx * 24}deg)`;
    }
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
  container.querySelector('#v2NavClose').addEventListener('click', () => navigate(store.lastNonNavRoute || '/home'));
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

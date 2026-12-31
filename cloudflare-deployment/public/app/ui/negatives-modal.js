/**
 * Spatial Negatives 4-Layer Unfold (空间底片四层展开)
 * Adapted from YHMX · Field Terminal src/negatives.js & src/negative-space.js (MIT License, Copyright (c) 2026 YHMX).
 * Exact 4-layer perspective projection with 5 analytic Springs, drag-to-orbit, corner tie-lines,
 * single-layer isolation, spacing slider, and color/halftone stock mode.
 */
import { Spring, runner, limit } from '../kinetics.js';
import { store, playTick } from '../store.js';
import { escapeHtml } from './dialog.js';

const W = 900;
const H = Math.round((9 / 16) * W);
const D = 4200;
const RAD = Math.PI / 180;
const CORNERS = [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]];
const fmt = n => Number(n.toFixed(2));

function computeProjection({ width, height, turn, elevation, roll, gap, select, lift }) {
  const a = turn * RAD, b = elevation * RAD, c = roll * RAD;
  const ca = Math.cos(a), sa = Math.sin(a);
  const cb = Math.cos(b), sb = Math.sin(b);
  const cc = Math.cos(c), sc = Math.sin(c);
  const rotate = ([x, y], z) => {
    const X = x * ca + z * sa;
    const Z = -x * sa + z * ca;
    const Y = y * cb - Z * sb;
    const P = D / (D - y * sb - Z * cb);
    return [(X * cc - Y * sc) * P, (X * sc + Y * cc) * P];
  };
  const compact = width < height;
  const pitch = gap * (compact ? 420 : 380);
  const stack = Array.from({ length: 4 }, (_, i) => {
    const z = pitch * (i - 1.5);
    return { points: CORNERS.map(pt => rotate(pt, z)), z, mid: rotate([0, 0], z) };
  });
  const pts = stack.flatMap(v => v.points);
  const minX = Math.min(...pts.map(q => q[0])), maxX = Math.max(...pts.map(q => q[0]));
  const minY = Math.min(...pts.map(q => q[1])), maxY = Math.max(...pts.map(q => q[1]));
  const scale = Math.min((width - 48) / Math.max(1, maxX - minX), (height - 48) / Math.max(1, maxY - minY)) * (0.90 - 0.02 * lift);
  const dx = -(minX + maxX) * 0.5 * scale;
  const dy = -(minY + maxY) * 0.5 * scale;
  const screen = ([x, y]) => [width * 0.5 + dx + x * scale, height * 0.5 + dy + y * scale];
  const baseTransform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) perspective(${(D * scale).toFixed(1)}px) scale3d(${scale.toFixed(4)},${scale.toFixed(4)},${scale.toFixed(4)}) rotateZ(${roll.toFixed(2)}deg) rotateX(${elevation.toFixed(2)}deg) rotateY(${turn.toFixed(2)}deg)`;

  const layers = stack.map(({ points, z, mid }, i) => {
    const pos = points.map(screen);
    const pin = pos[compact ? 1 : (elevation < 0 ? 0 : 3)];
    return {
      pos,
      mid: screen(mid),
      pin: pin.map(fmt),
      transform: `${baseTransform} translateZ(${z.toFixed(1)}px)`,
      opacity: select === i ? 1 : Math.max(0, 1 - lift),
    };
  });
  const seg = (p1, p2) => `M${p1.map(fmt)}L${p2.map(fmt)}`;
  const braces = CORNERS.map((_, i) => seg(layers[0].pos[i], layers[3].pos[i])).join('');
  const centre = seg(layers[0].mid, layers[3].mid);
  return { layers, braces, centre };
}

export function openNegativesModal({ title = '老北门 · 空间底片', src = '/assets/renders/still-northgate.webp', coord = '31.839°N / 117.269°E' } = {}) {
  const modal = document.createElement('div');
  modal.className = 'neg-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', '空间底片四层展开');

  const layerNames = ['01 远景 BASE', '02 标绘 GRID', '03 设施 MODEL', '04 近景 HUD'];
  modal.innerHTML = `
    <div class="neg-bg"></div>
    <header class="neg-header">
      <div class="neg-title">
        <span class="tag-num">NEG</span>
        <strong>${escapeHtml(title)}</strong>
        <span class="mono" style="font-size:10px;opacity:.68">${escapeHtml(coord)}</span>
      </div>
      <div class="neg-reel">
        <button type="button" data-stock="color" aria-pressed="true">原彩</button>
        <button type="button" data-stock="ink" aria-pressed="false">网点</button>
      </div>
      <button type="button" class="btn-outline btn-sm btn-ghost-dark" id="negClose">关闭 [Esc]</button>
    </header>

    <div class="neg-frame" id="negFrame">
      <svg class="neg-tie-lines" aria-hidden="true"><path id="negBraces" d=""/><path id="negCentre" class="centre" d=""/></svg>
      <div class="neg-glass neg-l0"><img src="${escapeHtml(src)}" alt="远景层" draggable="false"><span class="neg-tint"></span></div>
      <div class="neg-glass neg-l1">
        <svg viewBox="0 0 900 506" class="neg-svg-overlay" aria-hidden="true">
          <g fill="none" stroke="#2E9BFF" stroke-width="1.1" opacity="0.8">
            <rect x="34" y="34" width="832" height="438" stroke-dasharray="6 6"/>
            <line x1="450" y1="0" x2="450" y2="506" stroke-dasharray="3 6"/>
            <line x1="0" y1="253" x2="900" y2="253" stroke-dasharray="3 6"/>
            <ellipse cx="450" cy="253" rx="340" ry="120" transform="rotate(-8 450 253)"/>
          </g>
          <text x="52" y="64" fill="#2E9BFF" font-family="monospace" font-size="16">CS·2 // SURVEY LAYER 02</text>
        </svg>
      </div>
      <div class="neg-glass neg-l2"><img src="${escapeHtml(src)}" alt="设施层" draggable="false" class="neg-model-cut"></div>
      <div class="neg-glass neg-l3">
        <svg viewBox="0 0 900 506" class="neg-svg-overlay" aria-hidden="true">
          <g fill="none" stroke="#FFFFFF" stroke-width="1.2" opacity="0.88">
            <path d="M56 80 V52 H84 M816 52 H844 V80 M844 426 V454 H816 M84 454 H56 V426"/>
            <circle cx="450" cy="253" r="46" stroke="#F472B6" stroke-width="1.4"/>
            <line x1="420" y1="253" x2="480" y2="253" stroke="#2E9BFF"/>
            <line x1="450" y1="223" x2="450" y2="283" stroke="#2E9BFF"/>
          </g>
          <text x="58" y="438" fill="#E9EEF5" font-family="monospace" font-size="14">${escapeHtml(coord)} · LOCKED</text>
        </svg>
      </div>
      <div class="neg-labels">${layerNames.map((n, i) => `<i data-lbl="${i}">${n}</i>`).join('')}</div>
    </div>

    <footer class="neg-footer">
      <div class="neg-select-row">
        <button type="button" data-neg="-1" class="active">四层合览</button>
        ${['01 远景', '02 标绘', '03 设施', '04 近景'].map((l, i) => `<button type="button" data-neg="${i}">${l}</button>`).join('')}
      </div>
      <label class="neg-spacing">
        <span class="mono">展开间距</span>
        <input id="negRange" type="range" min="0" max="100" value="80">
        <output id="negOut" class="mono">80%</output>
      </label>
    </footer>
  `;
  document.body.appendChild(modal);

  const frame = modal.querySelector('#negFrame');
  const glasses = [...modal.querySelectorAll('.neg-glass')];
  const labels = [...modal.querySelectorAll('.neg-labels i')];
  const bracesEl = modal.querySelector('#negBraces');
  const centreEl = modal.querySelector('#negCentre');
  const range = modal.querySelector('#negRange');
  const out = modal.querySelector('#negOut');

  const turn = new Spring(-22, 2.38, 0.74);
  const elev = new Spring(14, 2.46, 0.79);
  const spread = new Spring(0, 2.27, 0.70);
  const focus = new Spring(0, 2.66, 0.75);
  const roll = new Spring(-4, 2.65, 0.78);
  const vars = [turn, elev, spread, focus, roll];

  let gap = 80, selected = -1, prior = 0, facing = -22, tilt = 14;
  let dragging = false, lx = 0, ly = 0;

  const draw = () => {
    const rect = frame.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const zoom = limit(focus.value, 0, 1);
    const sep = limit(spread.value, 0, 1.08);
    const proj = computeProjection({
      width: rect.width,
      height: rect.height,
      turn: turn.value,
      elevation: elev.value,
      roll: roll.value,
      gap: sep,
      select: prior,
      lift: zoom,
    });
    const wire = limit(sep * 3.2, 0, 1) * (1 - zoom);
    for (let i = 0; i < 4; i++) {
      const pl = proj.layers[i];
      glasses[i].style.transform = pl.transform;
      glasses[i].style.opacity = String(pl.opacity);
      labels[i].style.transform = `translate(${pl.pin[0]}px,${pl.pin[1]}px) translate(-50%,-50%)`;
      labels[i].style.opacity = String(wire);
    }
    bracesEl.setAttribute('d', proj.braces);
    bracesEl.style.opacity = String(wire * 0.65);
    centreEl.setAttribute('d', proj.centre);
    centreEl.style.opacity = String(wire * 0.5);
    return vars.some(s => s.moving);
  };

  const tick = runner(dt => {
    vars.forEach(s => s.step(dt));
    return draw();
  });

  const aim = (instant = false) => {
    const isolated = selected !== -1;
    turn.target = isolated ? 0 : facing;
    elev.target = isolated ? 0 : tilt;
    spread.target = isolated ? 0 : gap / 100;
    roll.target = isolated ? 0 : -4;
    focus.target = isolated ? 1 : 0;
    if (instant || store.settings.reducedMotion) {
      vars.forEach(s => s.snap());
      draw();
    } else {
      tick();
    }
  };

  frame.addEventListener('pointerdown', e => {
    if (selected !== -1 || store.settings.reducedMotion) return;
    dragging = true; lx = e.clientX; ly = e.clientY;
    frame.classList.add('grabbing');
    try { frame.setPointerCapture?.(e.pointerId); } catch {}
  });
  frame.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    facing = limit(facing + dx * 0.28, -42, 42);
    tilt = limit(tilt - dy * 0.22, -26, 26);
    turn.target = facing; elev.target = tilt;
    tick();
  });
  const end = () => { dragging = false; frame.classList.remove('grabbing'); };
  frame.addEventListener('pointerup', end);
  frame.addEventListener('pointercancel', end);

  range.addEventListener('input', e => {
    gap = Number(e.target.value);
    out.textContent = `${gap}%`;
    if (selected !== -1) { selected = -1; modal.querySelectorAll('[data-neg]').forEach(b => b.classList.toggle('active', b.dataset.neg === '-1')); }
    aim();
  });

  modal.querySelectorAll('[data-neg]').forEach(btn => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.neg);
      selected = n;
      if (n >= 0) prior = n;
      modal.querySelectorAll('[data-neg]').forEach(b => b.classList.toggle('active', b === btn));
      playTick(820, 0.025);
      aim();
    });
  });

  modal.querySelectorAll('[data-stock]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.stock;
      modal.classList.toggle('stock-ink', mode === 'ink');
      modal.querySelectorAll('[data-stock]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      playTick(920, 0.02);
    });
  });

  const onKey = e => { if (e.key === 'Escape') close(); };
  const onResize = () => draw();
  const close = () => {
    tick.stop();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    modal.remove();
  };
  modal.querySelector('#negClose').addEventListener('click', close);
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize, { passive: true });

  aim(false);
  return { close };
}

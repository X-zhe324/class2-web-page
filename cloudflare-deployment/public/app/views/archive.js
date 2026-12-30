/**
 * Activity Archive — Diagonal Split Stage
 * Features:
 *   - 480ms diagonal clip-path wipe + 3px leading #2E9BFF edge line + 45ms staggered right-pane reveal
 *   - Strictly 2 primary buttons (展开图文 / 标准六视图 ▾) + compact 管理 ▾ menu
 *   - In-stage Exploded Multi-Page view (with SVG leader stroke-dashoffset growth) & Six-View blueprint grid
 *   - 96×72 Float32Array zero-GC particle cloud dissolve (cancellable single rAF, Claude P1-23 fix)
 *   - Cached pointermove element refs & rect (Claude P1-30 fix)
 */
import { CONFIG, inferSceneSlug, getActivityCampus, getActivityCodename, resolveActivityCover } from '../config.js';
import { fetchActivities, deleteActivity } from '../api.js';
import { store, playTick } from '../store.js';
import { confirmDialog, toast, escapeHtml } from '../ui/dialog.js';
import { openActivityEditor } from '../ui/activity-editor.js';

const PER_PAGE = 5;

function getVisualForActivity(item) {
  const slug = inferSceneSlug(item);
  if (slug && CONFIG.sceneObjects[slug]) {
    return { src: CONFIG.sceneObjects[slug], isRender: true };
  }
  return { src: resolveActivityCover(item, { warm: false }), isRender: false };
}

function getPages(item) {
  if (Array.isArray(item?.pages) && item.pages.length) {
    return item.pages.map(p => ({
      image: String(p.image || '').includes('undefined.svg') ? resolveActivityCover(item) : (String(p.image || '').startsWith('/scenes/') ? resolveActivityCover({ cover: p.image }) : p.image),
      text: p.text || '',
    }));
  }
  const photos = Array.isArray(item?.photos) && item.photos.length ? item.photos : [item?.cover || '/scenes/campus.svg'];
  return photos.map(p => ({
    image: String(p || '').includes('undefined.svg') ? resolveActivityCover(item) : (String(p || '').startsWith('/scenes/') ? resolveActivityCover({ cover: p }) : p),
    text: item?.description || '',
  }));
}

export async function renderArchiveView(container, { param, query, navigate }) {
  let all = await fetchActivities();
  let campusFilter = query.get('campus') || 'all';
  let activeId = param || '';
  let thumbPage = 0;
  let stageMode = 'turntable'; // 'turntable' | 'explode' | 'sixview'

  let yaw = 0, pitch = 0, vyaw = 0, vpitch = 0, dragging = false, lastX = 0, lastY = 0;
  let rafTurn = 0, rafDissolve = 0;

  // Pre-allocated Float32Array particle pool for zero-GC 96×72 sampling dissolve
  const MAX_PTS = window.innerWidth < 768 ? 640 : 1900;
  const pX = new Float32Array(MAX_PTS);
  const pY = new Float32Array(MAX_PTS);
  const pVx = new Float32Array(MAX_PTS);
  const pVy = new Float32Array(MAX_PTS);
  const pSz = new Float32Array(MAX_PTS);
  const pCol = new Array(MAX_PTS);
  const offCanvas = document.createElement('canvas');
  offCanvas.width = 96; offCanvas.height = 72;
  const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

  const getFiltered = () => campusFilter === 'all' ? all : all.filter(a => getActivityCampus(a) === campusFilter);

  container.innerHTML = `
    <section class="archive-view arch-enter" aria-label="活动档案">
      <div class="arch-dark-pane dot-grid-dark">
        <div class="arch-giant-num" id="aGiantNum">01</div>
        <div class="cross light" style="left:20px;top:78px"></div>
      </div>
      <div class="arch-seam-line"></div>
      <div class="section-badge arch-head-badge"><span class="ico">A</span>活动档案</div>

      <div class="arch-stage" id="aStage">
        <svg class="arch-reticle hud-layer" id="aReticle" viewBox="0 0 400 400" aria-hidden="true">
          <circle cx="200" cy="200" r="176" fill="none" stroke="rgba(186,208,232,0.22)" stroke-width="0.8" stroke-dasharray="2 6"/>
          <circle cx="200" cy="200" r="142" fill="none" stroke="rgba(46,155,255,0.44)" stroke-width="0.9"/>
          <line x1="200" y1="12" x2="200" y2="40" stroke="#2E9BFF" stroke-width="1"/>
          <line x1="200" y1="360" x2="200" y2="388" stroke="rgba(186,208,232,0.42)" stroke-width="0.9"/>
          <line x1="12" y1="200" x2="40" y2="200" stroke="rgba(186,208,232,0.42)" stroke-width="0.9"/>
          <line x1="360" y1="200" x2="388" y2="200" stroke="#2E9BFF" stroke-width="1"/>
        </svg>
        <div id="aVisualSlot" class="arch-visual-slot"></div>
        <canvas class="arch-dissolve" id="aDissolve"></canvas>
      </div>

      <div class="arch-azel hud-layer">
        <div>AZ <b id="aAz">+000°</b></div>
        <div>EL <b id="aEl">+000°</b></div>
        <div style="opacity:.6" id="aStageHint">DRAG TO TILT · 96×72 CLOUD</div>
      </div>

      <div class="arch-right dot-grid">
        <div class="arch-stagger" style="--st:0;display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <button class="btn-outline btn-sm" type="button" id="aBackHome">← 返回总览</button>
          <button class="btn-outline btn-sm" type="button" id="aToSphere">3D 照片球 ↗</button>
          <details class="arch-admin-menu" id="aAdminMenu">
            <summary class="btn-outline btn-sm">管理 ▾</summary>
            <div class="arch-admin-pop">
              <button type="button" id="aNewBtn">＋ 新增活动</button>
              <button type="button" id="aEditBtn">编辑当前</button>
              <button type="button" class="danger" id="aDelBtn">删除当前</button>
            </div>
          </details>
        </div>

        <div class="arch-filter-row arch-stagger" style="--st:1" id="aFilters"></div>
        <h1 class="arch-code arch-stagger" style="--st:2" id="aCode">WELCOME</h1>
        <div class="arch-meta arch-stagger" style="--st:3">
          <span class="hazard hazard-sm"></span>
          <span id="aMetaId">ACT-01 · 2026-09-05</span>
        </div>
        <div class="arch-rule arch-stagger" style="--st:3"></div>
        <div class="arch-title-row arch-stagger" style="--st:4">
          <h2 id="aTitle">迎新见面会</h2>
          <button class="arch-loc-btn" type="button" id="aLocBtn"><span class="tag-num" id="aLocNum">01</span><span id="aLocName">老北门</span> ↗</button>
        </div>
        <p class="arch-desc arch-stagger" style="--st:5" id="aDesc"></p>

        <!-- Strictly 2 primary industrial action buttons per reference f_011 -->
        <div class="arch-btn-row arch-stagger" style="--st:6">
          <button class="btn-dark" type="button" id="aFanBtn">展开图文</button>
          <button class="btn-outline" type="button" id="aSixBtn">标准六视图 ▾</button>
        </div>
      </div>

      <div class="arch-thumbs-bar" id="aThumbs"></div>
    </section>
  `;

  const dissolveCanvas = container.querySelector('#aDissolve');
  const stage = container.querySelector('#aStage');
  const reticle = container.querySelector('#aReticle');
  const visualSlot = container.querySelector('#aVisualSlot');
  const azEl = container.querySelector('#aAz');
  const elEl = container.querySelector('#aEl');
  const fanBtn = container.querySelector('#aFanBtn');
  const sixBtn = container.querySelector('#aSixBtn');
  const stageHint = container.querySelector('#aStageHint');
  const adminMenu = container.querySelector('#aAdminMenu');

  let stageRect = stage.getBoundingClientRect();
  const refreshRect = () => { stageRect = stage.getBoundingClientRect(); };

  // High-density 96×72 Float32Array particle cloud dissolve (420ms, zero-GC, single rAF)
  const runDissolve = () => {
    if (!store.settings.particles || store.settings.reducedMotion) return;
    cancelAnimationFrame(rafDissolve);
    rafDissolve = 0;
    refreshRect();
    const W = stageRect.width, H = stageRect.height;
    if (!W || !H) return;
    dissolveCanvas.width = W; dissolveCanvas.height = H;
    const ctx = dissolveCanvas.getContext('2d');
    const sw = 96, sh = 72;
    let count = 0;

    const imgEl = visualSlot.querySelector('img');
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      try {
        offCtx.clearRect(0, 0, sw, sh);
        offCtx.drawImage(imgEl, 0, 0, sw, sh);
        const data = offCtx.getImageData(0, 0, sw, sh).data;
        const ox = W * 0.16, oy = H * 0.16;
        const rw = W * 0.68, rh = H * 0.68;
        const step = window.innerWidth < 768 ? 2 : 1;
        for (let y = 0; y < sh; y += step) {
          for (let x = 0; x < sw; x += step) {
            if (count >= MAX_PTS) break;
            const i = (y * sw + x) * 4;
            const a = data[i + 3];
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const lum = r * 0.299 + g * 0.587 + b * 0.114;
            if (a > 90 && lum > 22 && ((x + y) % 2 === 0 || Math.random() > 0.55)) {
              const px = ox + (x / sw) * rw;
              const py = oy + (y / sh) * rh;
              const dx = px - W * 0.5;
              const dy = py - H * 0.5;
              const mag = Math.max(24, Math.hypot(dx, dy));
              // Tangential swirl + radial dispersion
              pX[count] = px;
              pY[count] = py;
              pVx[count] = (dx / mag) * (2.6 + Math.random() * 5.2) - (dy / mag) * 1.4;
              pVy[count] = (dy / mag) * (2.6 + Math.random() * 5.2) + (dx / mag) * 1.4 - 0.6;
              pSz[count] = window.innerWidth < 768 ? 1.8 : 1.5;
              pCol[count] = (count % 5 === 0) ? '#2E9BFF' : `rgb(${r},${g},${b})`;
              count++;
            }
          }
        }
      } catch {}
    }
    if (count < 80) {
      count = Math.min(MAX_PTS, 360);
      for (let k = 0; k < count; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 20 + Math.random() * 110;
        pX[k] = W * 0.5 + Math.cos(ang) * rad;
        pY[k] = H * 0.5 + Math.sin(ang) * rad;
        pVx[k] = Math.cos(ang) * (2 + Math.random() * 4.5);
        pVy[k] = Math.sin(ang) * (2 + Math.random() * 4.5);
        pSz[k] = 1.6;
        pCol[k] = k % 4 === 0 ? '#2E9BFF' : '#DCE8F6';
      }
    }

    let f = 0;
    const total = 26; // ~420ms @ 60fps
    const step = () => {
      f++;
      ctx.clearRect(0, 0, W, H);
      const t = f / total;
      const alpha = Math.max(0, 1 - t * t);
      ctx.globalAlpha = alpha;
      for (let k = 0; k < count; k++) {
        pX[k] += pVx[k];
        pY[k] += pVy[k];
        pVx[k] *= 0.92;
        pVy[k] *= 0.92;
        ctx.fillStyle = pCol[k];
        ctx.fillRect(pX[k], pY[k], pSz[k], pSz[k]);
      }
      if (f < total) rafDissolve = requestAnimationFrame(step);
      else { ctx.clearRect(0, 0, W, H); rafDissolve = 0; }
    };
    rafDissolve = requestAnimationFrame(step);
  };

  const renderFilters = () => {
    const root = container.querySelector('#aFilters');
    const pills = [['all', `全部 (${all.length})`], ...CONFIG.campuses.map(c => [c.id, `${c.num} ${c.shortName}`])];
    root.innerHTML = pills.map(([id, label]) => `<button type="button" class="arch-filter-pill ${campusFilter === id ? 'active' : ''}" data-c="${id}">${label}</button>`).join('');
    root.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      campusFilter = b.dataset.c; thumbPage = 0; activeId = ''; stageMode = 'turntable';
      renderFilters(); renderActive(true);
    }));
  };

  const getActiveItem = () => {
    const list = getFiltered();
    if (!list.length) return { item: null, idx: -1, list };
    let idx = activeId ? list.findIndex(a => a.id === activeId) : 0;
    if (idx < 0) idx = 0;
    activeId = list[idx].id;
    thumbPage = Math.floor(idx / PER_PAGE);
    return { item: list[idx], idx, list };
  };

  let activeObjEl = null;
  const applyTurntable = () => {
    if (!activeObjEl || stageMode !== 'turntable') return;
    if (store.settings.reducedMotion) { activeObjEl.style.transform = 'none'; return; }
    activeObjEl.style.transform = `rotateY(${yaw.toFixed(1)}deg) rotateX(${pitch.toFixed(1)}deg)`;
    if (reticle) reticle.style.transform = `rotate(${(yaw * 0.5).toFixed(1)}deg)`;
    if (azEl) azEl.textContent = `${yaw >= 0 ? '+' : ''}${String(Math.round(yaw)).padStart(3, '0')}°`;
    if (elEl) elEl.textContent = `${pitch >= 0 ? '+' : ''}${String(Math.round(pitch)).padStart(3, '0')}°`;
  };

  const syncStageButtons = () => {
    fanBtn.textContent = stageMode === 'explode' ? '返回转台' : '展开图文';
    sixBtn.textContent = stageMode === 'sixview' ? '返回转台' : '标准六视图 ▾';
    fanBtn.className = stageMode === 'explode' ? 'btn-accent' : 'btn-dark';
    sixBtn.className = stageMode === 'sixview' ? 'btn-accent' : 'btn-outline';
    reticle.style.opacity = stageMode === 'turntable' ? '0.62' : '0.16';
    stageHint.textContent = stageMode === 'turntable'
      ? 'DRAG TO TILT · 96×72 CLOUD'
      : (stageMode === 'explode' ? 'IN-STAGE EXPLODED VIEW' : 'IN-STAGE ORTHOGRAPHIC MATRIX');
  };

  const renderVisual = (item) => {
    const vis = getVisualForActivity(item);
    const pages = getPages(item);
    if (stageMode === 'explode') {
      const shown = pages.slice(0, 4);
      visualSlot.innerHTML = `
        <div class="arch-inline-explode">
          <svg class="arch-leader-svg" viewBox="0 0 600 420" preserveAspectRatio="none" aria-hidden="true">
            <path class="leader-path" d="M300 210 L140 105 L70 105"/>
            <path class="leader-path" d="M300 210 L460 110 L530 110"/>
            <path class="leader-path" d="M300 210 L150 315 L70 315"/>
            <path class="leader-path" d="M300 210 L455 310 L530 310"/>
            <circle cx="300" cy="210" r="4" fill="#2E9BFF"/>
          </svg>
          <div class="arch-explode-grid">
            ${shown.map((p, i) => `
              <figure class="arch-explode-card" style="--ei:${i}">
                <img src="${escapeHtml(p.image)}" alt="第 ${i + 1} 页">
                <figcaption><b>P${String(i + 1).padStart(2, '0')}</b> ${escapeHtml((p.text || item.title).slice(0, 26))}</figcaption>
              </figure>
            `).join('')}
          </div>
        </div>
      `;
      activeObjEl = null;
    } else if (stageMode === 'sixview') {
      const cells = [
        null, ['TOP', pages[0]?.image || vis.src], null,
        ['LEFT', pages[1]?.image || vis.src], ['FRONT', vis.src, 'front'], ['RIGHT', pages[2]?.image || vis.src],
        null, ['BACK', pages[3]?.image || vis.src], null,
      ];
      visualSlot.innerHTML = `
        <div class="arch-inline-six">
          ${cells.map(c => c
            ? `<div class="arch-six-cell ${c[2] || ''}"><img src="${escapeHtml(c[1])}" alt="${c[0]}"><span>${c[0]}</span></div>`
            : `<div class="arch-six-cell empty"></div>`).join('')}
        </div>
      `;
      activeObjEl = null;
    } else {
      visualSlot.innerHTML = vis.isRender
        ? `<img class="arch-obj-img" id="aObjEl" src="${vis.src}" alt="${escapeHtml(item.title)}" draggable="false">`
        : `<div class="arch-viewfinder" id="aObjEl"><img src="${escapeHtml(vis.src)}" alt="${escapeHtml(item.title)}" draggable="false"></div>`;
      activeObjEl = visualSlot.querySelector('#aObjEl');
      applyTurntable();
    }
    syncStageButtons();
  };

  const renderActive = (withEffect = false) => {
    const { item, idx, list } = getActiveItem();
    const thumbsBar = container.querySelector('#aThumbs');

    if (!item) {
      container.querySelector('#aCode').textContent = 'EMPTY';
      container.querySelector('#aTitle').textContent = '暂无该地标关联活动';
      container.querySelector('#aDesc').textContent = '切换筛选条件或点击「管理 ▾」新增活动档案。';
      visualSlot.innerHTML = ''; thumbsBar.innerHTML = '';
      return;
    }

    if (withEffect && stageMode === 'turntable') runDissolve();
    const numStr = String(idx + 1).padStart(2, '0');
    const campus = CONFIG.campuses.find(c => c.id === getActivityCampus(item)) || CONFIG.campuses[0];

    container.querySelector('#aGiantNum').textContent = numStr;
    container.querySelector('#aCode').textContent = getActivityCodename(item, idx);
    container.querySelector('#aMetaId').textContent = `ACT-${numStr} · ${item.date || '—'}`;
    container.querySelector('#aTitle').textContent = item.title;
    container.querySelector('#aLocNum').textContent = campus.num;
    container.querySelector('#aLocName').textContent = campus.shortName;
    container.querySelector('#aDesc').textContent = item.description || '';

    renderVisual(item);

    const totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    const slice = list.slice(thumbPage * PER_PAGE, (thumbPage + 1) * PER_PAGE);
    thumbsBar.innerHTML = `
      ${totalPages > 1 ? `<button class="arch-page-btn" type="button" data-tp="-1" aria-label="上一页">‹</button>` : ''}
      ${slice.map((a, i) => {
        const realIdx = thumbPage * PER_PAGE + i;
        const v = getVisualForActivity(a);
        return `<button class="arch-thumb ${a.id === item.id ? 'active' : ''} ${v.isRender ? '' : 'is-photo'}" type="button" data-id="${escapeHtml(a.id)}" title="${escapeHtml(a.title)}">
          <img src="${escapeHtml(v.src)}" alt="${escapeHtml(a.title)}" loading="lazy">
          <span class="tnum">${String(realIdx + 1).padStart(2, '0')}</span>
        </button>`;
      }).join('')}
      ${totalPages > 1 ? `<button class="arch-page-btn" type="button" data-tp="1" aria-label="下一页">›</button>` : ''}
    `;
    thumbsBar.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
      activeId = b.dataset.id; stageMode = 'turntable'; playTick(820, 0.025); renderActive(true);
    }));
    thumbsBar.querySelectorAll('[data-tp]').forEach(b => b.addEventListener('click', () => {
      thumbPage = (thumbPage + Number(b.dataset.tp) + totalPages) % totalPages;
      activeId = list[thumbPage * PER_PAGE]?.id || '';
      stageMode = 'turntable';
      renderActive(false);
    }));
  };

  const kickTurn = () => {
    if (rafTurn || store.settings.reducedMotion || document.hidden || stageMode !== 'turntable') return;
    rafTurn = requestAnimationFrame(stepTurn);
  };
  const stepTurn = () => {
    rafTurn = 0;
    if (!dragging && stageMode === 'turntable') {
      yaw += vyaw; pitch += vpitch;
      vyaw *= 0.9; vpitch *= 0.9;
      pitch = Math.max(-22, Math.min(22, pitch));
      yaw = ((yaw + 180) % 360 + 360) % 360 - 180;
    }
    applyTurntable();
    if (dragging || Math.abs(vyaw) > 0.06 || Math.abs(vpitch) > 0.06) kickTurn();
  };

  stage.addEventListener('pointerdown', e => {
    if (store.settings.reducedMotion || stageMode !== 'turntable') return;
    dragging = true; lastX = e.clientX; lastY = e.clientY; vyaw = 0; vpitch = 0;
    try { stage.setPointerCapture?.(e.pointerId); } catch {}
    kickTurn();
  });
  stage.addEventListener('pointermove', e => {
    if (store.settings.reducedMotion || store.parallax <= 0 || stageMode !== 'turntable') return;
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      vyaw = dx * 0.32; vpitch = -dy * 0.22;
      yaw += vyaw; pitch = Math.max(-22, Math.min(22, pitch + vpitch));
      applyTurntable();
    } else if (stageRect.width > 0) {
      const nx = ((e.clientX - stageRect.left) / stageRect.width - 0.5) * 2;
      const ny = ((e.clientY - stageRect.top) / stageRect.height - 0.5) * 2;
      yaw = nx * 14 * store.parallax;
      pitch = -ny * 9 * store.parallax;
      applyTurntable();
    }
  });
  const endDrag = () => { dragging = false; kickTurn(); };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  container.querySelector('#aBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#aToSphere').addEventListener('click', () => navigate('/sphere'));
  container.querySelector('#aLocBtn').addEventListener('click', () => navigate('/route'));
  fanBtn.addEventListener('click', () => {
    const { item } = getActiveItem(); if (!item) return;
    stageMode = stageMode === 'explode' ? 'turntable' : 'explode';
    playTick(stageMode === 'explode' ? 920 : 680, 0.03);
    renderVisual(item);
  });
  sixBtn.addEventListener('click', () => {
    const { item } = getActiveItem(); if (!item) return;
    stageMode = stageMode === 'sixview' ? 'turntable' : 'sixview';
    playTick(stageMode === 'sixview' ? 920 : 680, 0.03);
    renderVisual(item);
  });

  container.querySelector('#aNewBtn').addEventListener('click', () => {
    adminMenu.open = false;
    openActivityEditor(null, saved => { all = store.activities; activeId = saved?.id || ''; stageMode = 'turntable'; renderFilters(); renderActive(true); });
  });
  container.querySelector('#aEditBtn').addEventListener('click', () => {
    adminMenu.open = false;
    const { item } = getActiveItem(); if (!item) return;
    openActivityEditor(item, saved => { all = store.activities; activeId = saved?.id || item.id; renderFilters(); renderActive(false); });
  });
  container.querySelector('#aDelBtn').addEventListener('click', async () => {
    adminMenu.open = false;
    const { item } = getActiveItem(); if (!item) return;
    const ok = await confirmDialog(`确定删除活动「${item.title}」吗？`, '删除活动确认');
    if (!ok) return;
    try {
      await deleteActivity(item.id);
      all = store.activities; activeId = ''; stageMode = 'turntable'; toast('活动已删除');
      renderFilters(); renderActive(true);
    } catch (err) { toast(err.message || '删除失败'); }
  });

  const onKey = e => {
    if (e.target?.matches?.('input,textarea,select')) return;
    const { idx, list } = getActiveItem();
    if (!list.length) return;
    if (e.key === 'ArrowRight') { activeId = list[(idx + 1) % list.length].id; stageMode = 'turntable'; renderActive(true); }
    else if (e.key === 'ArrowLeft') { activeId = list[(idx - 1 + list.length) % list.length].id; stageMode = 'turntable'; renderActive(true); }
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', refreshRect, { passive: true });

  renderFilters();
  renderActive(false);

  return () => {
    cancelAnimationFrame(rafTurn);
    cancelAnimationFrame(rafDissolve);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', refreshRect);
  };
}

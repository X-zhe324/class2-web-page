import { CONFIG, inferSceneSlug, getActivityCampus, getActivityCodename } from '../config.js';
import { fetchActivities, deleteActivity } from '../api.js';
import { store, playTick } from '../store.js';
import { openDialog, confirmDialog, toast, escapeHtml } from '../ui/dialog.js';
import { openActivityEditor } from '../ui/activity-editor.js';

const PER_PAGE = 5;

function getVisualForActivity(item) {
  const slug = inferSceneSlug(item);
  if (slug && CONFIG.sceneObjects[slug]) {
    return { src: CONFIG.sceneObjects[slug], isRender: true };
  }
  const cover = item?.cover || item?.photos?.[0] || '/scenes/campus.svg';
  return { src: cover, isRender: false };
}

function getPages(item) {
  if (Array.isArray(item?.pages) && item.pages.length) return item.pages;
  const photos = Array.isArray(item?.photos) && item.photos.length ? item.photos : [item?.cover || '/scenes/campus.svg'];
  return photos.map(p => ({
    image: String(p || '').includes('undefined.svg') ? '/scenes/campus.svg' : p,
    text: item?.description || '',
  }));
}

export async function renderArchiveView(container, { param, query, navigate }) {
  let all = await fetchActivities();
  let campusFilter = query.get('campus') || 'all';
  let activeId = param || '';
  let thumbPage = 0;

  const getFiltered = () => campusFilter === 'all' ? all : all.filter(a => getActivityCampus(a) === campusFilter);

  container.innerHTML = `
    <section class="archive-view" aria-label="活动档案">
      <div class="arch-dark-pane dot-grid-dark">
        <div class="arch-giant-num" id="aGiantNum">01</div>
        <div class="cross light" style="left:16px;top:76px"></div>
      </div>
      <div class="arch-seam-line"></div>
      <div class="section-badge arch-head-badge"><span class="ico">▤</span>活动档案</div>

      <div class="arch-stage" id="aStage">
        <svg class="arch-reticle hud-layer" viewBox="0 0 400 400" aria-hidden="true">
          <circle cx="200" cy="200" r="170" fill="none" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 6"/>
          <circle cx="200" cy="200" r="136" fill="none" stroke="rgba(255,229,0,0.3)"/>
          <line x1="200" y1="16" x2="200" y2="44" stroke="#FFE500"/>
          <line x1="200" y1="356" x2="200" y2="384" stroke="rgba(255,255,255,0.4)"/>
          <line x1="16" y1="200" x2="44" y2="200" stroke="rgba(255,255,255,0.4)"/>
          <line x1="356" y1="200" x2="384" y2="200" stroke="#FFE500"/>
        </svg>
        <div id="aVisualSlot" style="display:grid;place-items:center;width:100%;height:100%;position:relative;z-index:2"></div>
        <canvas class="arch-dissolve" id="aDissolve"></canvas>
      </div>

      <div class="arch-azel hud-layer">
        <div>AZ <b id="aAz">+018°</b></div>
        <div>EL <b id="aEl">+012°</b></div>
        <div style="opacity:.6">MOVE TO INSPECT</div>
      </div>

      <div class="arch-right dot-grid">
        <div class="arch-filter-row" id="aFilters"></div>
        <h1 class="arch-code" id="aCode">WELCOME</h1>
        <div class="arch-meta">
          <span class="hazard hazard-sm"></span>
          <span>活动档案</span><span>|</span>
          <span id="aMetaId">ACT-01 · 2026-09-05</span>
        </div>
        <div class="arch-rule"></div>
        <div class="arch-title-row">
          <h2 id="aTitle">迎新见面会</h2>
          <button class="arch-loc-btn" type="button" id="aLocBtn"><span class="tag-num" id="aLocNum">01</span><span id="aLocName">东区</span> ↗</button>
        </div>
        <p class="arch-desc" id="aDesc"></p>
        <div class="arch-btn-row">
          <button class="btn-dark btn-sm" type="button" id="aFanBtn">▤ 展开图文</button>
          <button class="btn-outline btn-sm" type="button" id="aSixBtn">⊞ 标准视图</button>
          <button class="btn-accent btn-sm" type="button" id="aNewBtn">＋ 新增</button>
          <button class="btn-outline btn-sm" type="button" id="aEditBtn">编辑</button>
          <button class="btn-danger btn-sm" type="button" id="aDelBtn">删除</button>
        </div>
      </div>

      <div class="arch-thumbs-bar" id="aThumbs"></div>
    </section>
  `;

  const dissolveCanvas = container.querySelector('#aDissolve');
  const stage = container.querySelector('#aStage');

  const runDissolve = () => {
    if (!store.settings.particles || store.settings.reducedMotion) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dissolveCanvas.width = rect.width; dissolveCanvas.height = rect.height;
    const ctx = dissolveCanvas.getContext('2d');
    const pts = Array.from({ length: 120 }, () => ({
      x: rect.width * (0.24 + Math.random() * 0.52),
      y: rect.height * (0.24 + Math.random() * 0.52),
      vx: (Math.random() - 0.5) * 4.5,
      vy: (Math.random() - 0.5) * 4.5 - 1,
      s: 2 + Math.random() * 4,
      c: Math.random() > 0.72 ? '#FFE500' : 'rgba(235,238,242,0.85)',
    }));
    let f = 0;
    const step = () => {
      f++;
      ctx.clearRect(0, 0, dissolveCanvas.width, dissolveCanvas.height);
      const a = Math.max(0, 1 - f / 22);
      ctx.globalAlpha = a;
      pts.forEach(p => { p.x += p.vx; p.y += p.vy; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s); });
      if (a > 0.02) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, dissolveCanvas.width, dissolveCanvas.height);
    };
    requestAnimationFrame(step);
  };

  const renderFilters = () => {
    const root = container.querySelector('#aFilters');
    const pills = [
      ['all', `全部 (${all.length})`],
      ...CONFIG.campuses.map(c => [c.id, `${c.num} ${c.name}`]),
    ];
    root.innerHTML = pills.map(([id, label]) => `<button type="button" class="arch-filter-pill ${campusFilter === id ? 'active' : ''}" data-c="${id}">${label}</button>`).join('');
    root.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      campusFilter = b.dataset.c;
      thumbPage = 0;
      activeId = '';
      renderFilters();
      renderActive(true);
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

  const renderActive = (withEffect = false) => {
    const { item, idx, list } = getActiveItem();
    const visualSlot = container.querySelector('#aVisualSlot');
    const thumbsBar = container.querySelector('#aThumbs');

    if (!item) {
      container.querySelector('#aCode').textContent = 'EMPTY';
      container.querySelector('#aTitle').textContent = '暂无该校区活动';
      container.querySelector('#aDesc').textContent = '可切换筛选条件或点击「新增」添加活动档案。';
      visualSlot.innerHTML = '';
      thumbsBar.innerHTML = '';
      return;
    }

    if (withEffect) runDissolve();
    const numStr = String(idx + 1).padStart(2, '0');
    const vis = getVisualForActivity(item);
    const campus = CONFIG.campuses.find(c => c.id === getActivityCampus(item)) || CONFIG.campuses[0];

    container.querySelector('#aGiantNum').textContent = numStr;
    container.querySelector('#aCode').textContent = getActivityCodename(item, idx);
    container.querySelector('#aMetaId').textContent = `ACT-${numStr} · ${item.date || '—'}`;
    container.querySelector('#aTitle').textContent = item.title;
    container.querySelector('#aLocNum').textContent = campus.num;
    container.querySelector('#aLocName').textContent = campus.name;
    container.querySelector('#aDesc').textContent = item.description || '';

    visualSlot.innerHTML = vis.isRender
      ? `<img class="arch-obj-img" id="aObjEl" src="${vis.src}" alt="${escapeHtml(item.title)}">`
      : `<div class="arch-viewfinder" id="aObjEl"><img src="${escapeHtml(vis.src)}" alt="${escapeHtml(item.title)}"></div>`;

    const totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    const slice = list.slice(thumbPage * PER_PAGE, (thumbPage + 1) * PER_PAGE);
    thumbsBar.innerHTML = `
      ${totalPages > 1 ? `<button class="arch-page-btn" type="button" data-tp="-1" aria-label="上一页">‹</button>` : ''}
      ${slice.map((a, i) => {
        const realIdx = thumbPage * PER_PAGE + i;
        const v = getVisualForActivity(a);
        return `<button class="arch-thumb ${a.id === item.id ? 'active' : ''} ${v.isRender ? '' : 'is-photo'}" type="button" data-id="${escapeHtml(a.id)}" title="${escapeHtml(a.title)}">
          <img src="${escapeHtml(v.src)}" alt="${escapeHtml(a.title)}">
          <span class="tnum">${String(realIdx + 1).padStart(2, '0')}</span>
        </button>`;
      }).join('')}
      ${totalPages > 1 ? `<button class="arch-page-btn" type="button" data-tp="1" aria-label="下一页">›</button>` : ''}
    `;
    thumbsBar.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
      activeId = b.dataset.id;
      playTick(820, 0.025);
      renderActive(true);
    }));
    thumbsBar.querySelectorAll('[data-tp]').forEach(b => b.addEventListener('click', () => {
      thumbPage = (thumbPage + Number(b.dataset.tp) + totalPages) % totalPages;
      activeId = list[thumbPage * PER_PAGE]?.id || '';
      renderActive(false);
    }));
  };

  // Pointer parallax on stage
  stage.addEventListener('pointermove', e => {
    const el = container.querySelector('#aObjEl');
    if (!el || store.settings.reducedMotion || store.parallax <= 0) return;
    const r = stage.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
    const ry = nx * 16 * store.parallax;
    const rx = -ny * 10 * store.parallax;
    el.style.transform = `rotateY(${ry.toFixed(1)}deg) rotateX(${rx.toFixed(1)}deg) translate3d(${(nx * 10).toFixed(1)}px,${(ny * 7).toFixed(1)}px,0)`;
    container.querySelector('#aAz').textContent = `${ry >= 0 ? '+' : ''}${String(Math.round(ry)).padStart(3, '0')}°`;
    container.querySelector('#aEl').textContent = `${rx >= 0 ? '+' : ''}${String(Math.round(rx)).padStart(3, '0')}°`;
  });
  stage.addEventListener('pointerleave', () => {
    const el = container.querySelector('#aObjEl');
    if (el) el.style.transform = 'none';
  });

  // Buttons
  container.querySelector('#aLocBtn').addEventListener('click', () => navigate('/route'));
  container.querySelector('#aFanBtn').addEventListener('click', () => {
    const { item } = getActiveItem(); if (!item) return;
    const pages = getPages(item);
    openDialog({
      title: `${item.title} — 展开图文（共 ${pages.length} 页）`,
      badge: 'PAGES',
      size: 'wide',
      content: `<div class="fan-stage">${pages.map((p, i) => `
        <div class="fan-card">
          <span class="fc-num">PAGE ${String(i + 1).padStart(2, '0')}</span>
          <img src="${escapeHtml(p.image)}" alt="第 ${i + 1} 页">
          <p>${escapeHtml(p.text || '（无文字说明）')}</p>
        </div>
      `).join('')}</div>`,
    }).bodyEl.style.padding = '0';
  });

  container.querySelector('#aSixBtn').addEventListener('click', () => {
    const { item } = getActiveItem(); if (!item) return;
    const pages = getPages(item);
    const vis = getVisualForActivity(item);
    const labels = ['TOP / 顶视', 'LEFT / 左视', 'FRONT / 主视', 'RIGHT / 右视', 'BACK / 背视'];
    const srcs = [0, 1, 0, 2, 3].map(i => pages[i % pages.length]?.image || vis.src);
    const layout = [
      null, [labels[0], srcs[0]], null,
      [labels[1], srcs[1]], [labels[2], srcs[2], 'front'], [labels[3], srcs[3]],
      null, [labels[4], srcs[4]], null,
    ];
    openDialog({
      title: `${item.title} — 标准视图（六向矩阵）`,
      badge: 'ORTHO',
      content: `<div class="six-grid">${layout.map(c => c
        ? `<div class="six-cell ${c[2] || ''}"><img src="${escapeHtml(c[1])}" alt="${c[0]}"><span>${c[0]}</span></div>`
        : '<div class="six-cell empty"></div>').join('')}</div>`,
    }).bodyEl.style.padding = '0';
  });

  container.querySelector('#aNewBtn').addEventListener('click', () => {
    openActivityEditor(null, saved => { all = store.activities; activeId = saved?.id || ''; renderFilters(); renderActive(true); });
  });
  container.querySelector('#aEditBtn').addEventListener('click', () => {
    const { item } = getActiveItem(); if (!item) return;
    openActivityEditor(item, saved => { all = store.activities; activeId = saved?.id || item.id; renderFilters(); renderActive(false); });
  });
  container.querySelector('#aDelBtn').addEventListener('click', async () => {
    const { item } = getActiveItem(); if (!item) return;
    const ok = await confirmDialog(`确定删除活动「${item.title}」吗？该操作将同步删除 D1 记录与无引用 R2 图片。`, '删除活动确认');
    if (!ok) return;
    try {
      await deleteActivity(item.id);
      all = store.activities;
      activeId = '';
      toast('活动已删除');
      renderFilters();
      renderActive(true);
    } catch (err) {
      toast(err.message || '删除失败');
    }
  });

  const onKey = e => {
    if (e.target.matches('input,textarea,select')) return;
    const { idx, list } = getActiveItem();
    if (!list.length) return;
    if (e.key === 'ArrowRight') { activeId = list[(idx + 1) % list.length].id; renderActive(true); }
    else if (e.key === 'ArrowLeft') { activeId = list[(idx - 1 + list.length) % list.length].id; renderActive(true); }
  };
  window.addEventListener('keydown', onKey);

  renderFilters();
  renderActive(false);

  return () => window.removeEventListener('keydown', onKey);
}

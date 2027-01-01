/**
 * Activity Archive — Real 3D Hyper3D GLB Models + True Six-View + Full-Viewport Story Reader (Items 7 & 10)
 * - Uses genuine WebGL1 GLB viewer (glb-stage.js) when CONFIG.sceneModels[slug] exists
 * - Shows honest wireframe placeholder when a model has not yet arrived (NEVER fakes with 2D sticker!)
 * - Standard six-view calls glbStage.renderSixViews() for authentic 3D angles
 * - Story Reader opens completely FULL-VIEWPORT (100vw × 100dvh, Item 10)
 * - Keeps 「管理 ▾」 (新增 / 编辑 / 删除) unchanged
 */
import { CONFIG, inferSceneSlug, getActivityCampus, getActivityCodename, resolveActivityCover } from '../config.js';
import { fetchActivities, deleteActivity } from '../api.js';
import { store, playTick } from '../store.js';
import { confirmDialog, toast, escapeHtml } from '../ui/dialog.js';
import { openActivityEditor } from '../ui/activity-editor.js';
import { createGlbStage } from '../ui/glb-stage.js';

const PER_PAGE = 5;

const MODEL_PROMPT_REF = {
  welcome: '01', autumn: '02', basketball: '03', winter: '04', study: '05',
  books: '06', campus: '07', friends: '08', garden: '09', lights: '10',
};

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
  let stageMode = 'turntable'; // 'turntable' | 'sixview'
  let activeGlb = null;
  let activeReader = null;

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
      </div>

      <div class="arch-azel hud-layer">
        <div>AZ <b id="aAz">+026°</b></div>
        <div>EL <b id="aEl">+014°</b></div>
        <div style="opacity:.68" id="aStageHint">DRAG 360° · REAL 3D GLB</div>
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

        <div class="arch-btn-row arch-stagger" style="--st:6">
          <button class="btn-dark" type="button" id="aReadBtn">阅读图文（全屏）</button>
          <button class="btn-outline" type="button" id="aSixBtn">标准六视图 ▾</button>
        </div>
      </div>

      <div class="arch-thumbs-bar" id="aThumbs"></div>
    </section>
  `;

  const visualSlot = container.querySelector('#aVisualSlot');
  const reticle = container.querySelector('#aReticle');
  const azEl = container.querySelector('#aAz');
  const elEl = container.querySelector('#aEl');
  const sixBtn = container.querySelector('#aSixBtn');
  const stageHint = container.querySelector('#aStageHint');
  const adminMenu = container.querySelector('#aAdminMenu');

  // Full-Viewport Story Reader (Item 10)
  const openStoryReader = item => {
    activeReader?.close?.();
    const pages = getPages(item);
    let pageIdx = 0;

    const rd = document.createElement('div');
    rd.className = 'arch-fs-reader';
    rd.setAttribute('role', 'dialog');
    rd.setAttribute('aria-modal', 'true');
    rd.setAttribute('aria-label', `${item.title} 全屏图文阅读`);

    const drawPage = () => {
      const p = pages[pageIdx] || { image: resolveActivityCover(item), text: item.description || '' };
      rd.innerHTML = `
        <header class="afr-head">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="tag-num">READER</span>
            <strong>${escapeHtml(item.title)}</strong>
            <span class="mono" style="font-size:10px;opacity:.65">${escapeHtml(item.date || '')}</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="mono" style="font-size:11px;color:var(--accent-bright)">${pageIdx + 1} / ${pages.length}</span>
            <button type="button" class="btn-accent btn-sm" id="afrClose">关闭 [Esc]</button>
          </div>
        </header>
        <div class="afr-body">
          <div class="afr-media">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(item.title)} 第 ${pageIdx + 1} 页">
          </div>
          <div class="afr-copy">
            <h2>${escapeHtml(item.title)}</h2>
            <p>${escapeHtml(p.text || item.description || '')}</p>
            ${pages.length > 1 ? `<div class="afr-nav">
              <button type="button" class="btn-outline btn-sm btn-ghost-dark" id="afrPrev">‹ 上一页</button>
              <button type="button" class="btn-accent btn-sm" id="afrNext">下一页 ›</button>
            </div>` : ''}
          </div>
        </div>
      `;
      rd.querySelector('#afrClose').addEventListener('click', close);
      rd.querySelector('#afrPrev')?.addEventListener('click', () => { pageIdx = (pageIdx - 1 + pages.length) % pages.length; drawPage(); });
      rd.querySelector('#afrNext')?.addEventListener('click', () => { pageIdx = (pageIdx + 1) % pages.length; drawPage(); });
    };

    const onKey = e => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' && pages.length > 1) { pageIdx = (pageIdx + 1) % pages.length; drawPage(); }
      else if (e.key === 'ArrowLeft' && pages.length > 1) { pageIdx = (pageIdx - 1 + pages.length) % pages.length; drawPage(); }
    };
    const close = () => {
      window.removeEventListener('keydown', onKey);
      rd.remove();
      if (activeReader?.el === rd) activeReader = null;
    };
    document.body.appendChild(rd);
    drawPage();
    window.addEventListener('keydown', onKey);
    activeReader = { el: rd, close };
  };

  const renderFilters = () => {
    const root = container.querySelector('#aFilters');
    const pills = [['all', `全部 (${all.length})`], ...CONFIG.campuses.map(c => [c.id, `${c.num} ${c.shortName}`])];
    root.innerHTML = pills.map(([id, label]) => `<button type="button" class="arch-filter-pill ${campusFilter === id ? 'active' : ''}" data-c="${id}">${label}</button>`).join('');
    root.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      campusFilter = b.dataset.c; thumbPage = 0; activeId = ''; stageMode = 'turntable';
      renderFilters(); renderActive();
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

  const cleanupGlb = () => {
    if (activeGlb) { activeGlb.destroy(); activeGlb = null; }
  };

  const renderVisual = async item => {
    const slug = inferSceneSlug(item) || 'welcome';
    const modelUrl = CONFIG.sceneModels?.[slug] || null;
    sixBtn.textContent = stageMode === 'sixview' ? '返回 3D 实物' : '标准六视图 ▾';
    sixBtn.className = stageMode === 'sixview' ? 'btn-accent' : 'btn-outline';
    reticle.style.opacity = stageMode === 'turntable' ? '0.62' : '0.16';

    if (!modelUrl) {
      cleanupGlb();
      stageHint.textContent = `AWAITING 3D MODEL // ${slug.toUpperCase()}`;
      azEl.textContent = '---'; elEl.textContent = '---';
      sixBtn.disabled = true;
      visualSlot.innerHTML = `
        <div class="arch-model-pending">
          <svg viewBox="0 0 120 120" width="92" height="92" aria-hidden="true">
            <polygon points="60,12 106,36 106,84 60,108 14,84 14,36" fill="none" stroke="#2E9BFF" stroke-width="1.4" stroke-dasharray="4 4"/>
            <polyline points="14,36 60,60 106,36" fill="none" stroke="rgba(186,208,232,0.55)" stroke-width="1"/>
            <line x1="60" y1="60" x2="60" y2="108" stroke="rgba(186,208,232,0.55)" stroke-width="1"/>
            <circle cx="60" cy="60" r="4" fill="#F472B6"/>
          </svg>
          <strong class="mono">3D MODEL PENDING</strong>
          <span>物件 <code>${escapeHtml(slug)}</code> 暂无实物 GLB 模型</span>
          <small>请参考提示词报告 #${MODEL_PROMPT_REF[slug] || '??'} 补生成后接入</small>
        </div>
      `;
      return;
    }

    sixBtn.disabled = false;
    if (stageMode === 'sixview' && activeGlb?.ok) {
      const views = activeGlb.renderSixViews();
      stageHint.textContent = 'TRUE 3D ORTHO SIX-VIEW';
      visualSlot.innerHTML = `
        <div class="arch-inline-six">
          ${views.map(v => `<div class="arch-six-cell ${v.label === 'FRONT' ? 'front' : ''}"><img src="${v.src}" alt="${v.label}"><span>${v.label}</span></div>`).join('')}
        </div>
      `;
      return;
    }

    // Mount live 3D GLB canvas
    cleanupGlb();
    stageHint.textContent = `DRAG 360° · REAL 3D GLB (${slug.toUpperCase()})`;
    visualSlot.innerHTML = `<canvas class="arch-glb-canvas" id="aGlbCanvas" aria-label="可 360° 拖拽旋转的真实 3D 物件模型"></canvas>`;
    const cEl = visualSlot.querySelector('#aGlbCanvas');
    activeGlb = createGlbStage(cEl, {
      onAngle: (y, p) => {
        azEl.textContent = `${y >= 0 ? '+' : ''}${String(Math.round(y)).padStart(3, '0')}°`;
        elEl.textContent = `${p >= 0 ? '+' : ''}${String(Math.round(p)).padStart(3, '0')}°`;
      },
    });
    if (!activeGlb.ok) {
      visualSlot.innerHTML = `<div class="arch-model-pending"><strong>WebGL 不可用</strong><span>无法加载真实 3D 模型</span></div>`;
      return;
    }
    try {
      await activeGlb.load(modelUrl);
      if (stageMode === 'sixview') {
        const views = activeGlb.renderSixViews();
        visualSlot.innerHTML = `
          <div class="arch-inline-six">
            ${views.map(v => `<div class="arch-six-cell ${v.label === 'FRONT' ? 'front' : ''}"><img src="${v.src}" alt="${v.label}"><span>${v.label}</span></div>`).join('')}
          </div>
        `;
      }
    } catch (err) {
      visualSlot.innerHTML = `<div class="arch-model-pending"><strong>模型加载失败</strong><span>${escapeHtml(err.message)}</span></div>`;
    }
  };

  const renderActive = () => {
    const { item, idx, list } = getActiveItem();
    const thumbsBar = container.querySelector('#aThumbs');
    if (!item) {
      cleanupGlb();
      container.querySelector('#aCode').textContent = 'EMPTY';
      container.querySelector('#aTitle').textContent = '暂无该地标关联活动';
      container.querySelector('#aDesc').textContent = '切换筛选条件或点击「管理 ▾」新增活动档案。';
      visualSlot.innerHTML = ''; thumbsBar.innerHTML = '';
      return;
    }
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
        const sl = inferSceneSlug(a);
        const has3d = Boolean(sl && CONFIG.sceneModels?.[sl]);
        return `<button class="arch-thumb ${a.id === item.id ? 'active' : ''}" type="button" data-id="${escapeHtml(a.id)}" title="${escapeHtml(a.title)}${has3d ? '（3D 实物）' : '（待补模型）'}">
          <img src="${escapeHtml(resolveActivityCover(a, { warm: false }))}" alt="${escapeHtml(a.title)}" loading="lazy">
          ${has3d ? '<span class="t3d">3D</span>' : ''}
          <span class="tnum">${String(realIdx + 1).padStart(2, '0')}</span>
        </button>`;
      }).join('')}
      ${totalPages > 1 ? `<button class="arch-page-btn" type="button" data-tp="1" aria-label="下一页">›</button>` : ''}
    `;
    thumbsBar.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
      activeId = b.dataset.id; stageMode = 'turntable'; playTick(820, 0.025); renderActive();
    }));
    thumbsBar.querySelectorAll('[data-tp]').forEach(b => b.addEventListener('click', () => {
      thumbPage = (thumbPage + Number(b.dataset.tp) + totalPages) % totalPages;
      activeId = list[thumbPage * PER_PAGE]?.id || '';
      stageMode = 'turntable';
      renderActive();
    }));
  };

  container.querySelector('#aBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#aToSphere').addEventListener('click', () => navigate('/sphere'));
  container.querySelector('#aLocBtn').addEventListener('click', () => navigate('/route'));
  container.querySelector('#aReadBtn').addEventListener('click', () => {
    const { item } = getActiveItem(); if (item) openStoryReader(item);
  });
  sixBtn.addEventListener('click', () => {
    const { item } = getActiveItem(); if (!item) return;
    stageMode = stageMode === 'sixview' ? 'turntable' : 'sixview';
    playTick(stageMode === 'sixview' ? 920 : 680, 0.03);
    renderVisual(item);
  });
  container.querySelector('#aNewBtn').addEventListener('click', () => {
    adminMenu.open = false;
    openActivityEditor(null, saved => { all = store.activities; activeId = saved?.id || ''; stageMode = 'turntable'; renderFilters(); renderActive(); });
  });
  container.querySelector('#aEditBtn').addEventListener('click', () => {
    adminMenu.open = false;
    const { item } = getActiveItem(); if (!item) return;
    openActivityEditor(item, saved => { all = store.activities; activeId = saved?.id || item.id; renderFilters(); renderActive(); });
  });
  container.querySelector('#aDelBtn').addEventListener('click', async () => {
    adminMenu.open = false;
    const { item } = getActiveItem(); if (!item) return;
    if (!await confirmDialog(`确定删除活动「${item.title}」吗？`, '删除活动确认')) return;
    try {
      await deleteActivity(item.id);
      all = store.activities; activeId = ''; stageMode = 'turntable'; toast('活动已删除');
      renderFilters(); renderActive();
    } catch (err) { toast(err.message || '删除失败'); }
  });

  const onResize = () => activeGlb?.resize?.();
  const onKey = e => {
    if (activeReader || e.target?.matches?.('input,textarea,select')) return;
    const { idx, list } = getActiveItem();
    if (!list.length) return;
    if (e.key === 'ArrowRight') { activeId = list[(idx + 1) % list.length].id; stageMode = 'turntable'; renderActive(); }
    else if (e.key === 'ArrowLeft') { activeId = list[(idx - 1 + list.length) % list.length].id; stageMode = 'turntable'; renderActive(); }
  };
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('keydown', onKey);

  renderFilters();
  renderActive();

  return () => {
    cleanupGlb();
    activeReader?.close?.();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKey);
  };
}

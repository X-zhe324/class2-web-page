/**
 * Classmate Notes — 8 Kinetic Swiss Parametric Poster Printworks + 3-Plate Spot-Color Split
 * Upgrades (Items 1 & 2):
 *   1. Full-viewport Poster Zoom Lightbox:
 *      - Click active poster (normal OR 3-plate split) or 「放大检视」 -> fills viewport
 *      - Wheel zoom (0.75x..4.0x), drag pan, 2-finger pinch zoom, double-click zoom/restore toggle
 *      - Preserves 3-plate split state inside & outside lightbox; closes via btn/backdrop/Esc
 *   2. Smooth scrollable 59-member bottom strip (`‹` / `›` buttons + vertical-wheel -> horizontal scroll
 *      + slim visible scrollbar + active item always kept in view)
 */
import { fetchRoster, fetchClassmateStory, saveClassmateStory, deleteClassmateStory, compressImageFile } from '../api.js';
import { store, subscribe, canEditMember, playTick } from '../store.js';
import { openDialog, confirmDialog, toast, escapeHtml } from '../ui/dialog.js';
import { POSTER_THEMES, buildPosterHTML, renderPosterArtSvg, renderPosterPlatesHTML } from '../ui/poster-templates.js';

const GROUPS = [
  ['all', '全部 59'],
  ['1-15', '01–15'],
  ['16-30', '16–30'],
  ['31-45', '31–45'],
  ['46-59', '46–59'],
];

export async function renderNotesView(container, { param, navigate }) {
  let roster = await fetchRoster(true);
  let activeGroup = 'all';
  let searchQ = '';
  let activeIdx = 0;
  let splitMode = false;
  let activeLightbox = null;
  const paramValues = POSTER_THEMES.map(t => t.start);

  if (param) {
    const found = roster.findIndex(m => m.apiName === param || m.unit === param || m.num === param);
    if (found >= 0) activeIdx = found;
  }

  const getFiltered = () => roster.filter(m => {
    if (activeGroup !== 'all') {
      const [lo, hi] = activeGroup.split('-').map(Number);
      if (m.slot < lo || m.slot > hi) return false;
    }
    if (searchQ) {
      const q = searchQ.toLowerCase();
      return (m.displayName + m.unit + m.num + POSTER_THEMES[(m.slot - 1) % 8].word).toLowerCase().includes(q);
    }
    return true;
  });

  container.innerHTML = `
    <section class="notes-view dot-grid" aria-label="同学手记 · 动态海报印版">
      <svg class="notes-compass hud-layer" viewBox="0 0 680 680" aria-hidden="true">
        <defs><pattern id="notesDot" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="1.5" fill="var(--contour-stroke)"/></pattern></defs>
        <circle cx="340" cy="340" r="290" fill="none" stroke="var(--contour-stroke)" stroke-width="1" stroke-dasharray="3 6"/>
        <circle cx="340" cy="340" r="228" fill="url(#notesDot)" opacity="0.65"/>
        <circle cx="340" cy="340" r="160" fill="none" stroke="var(--contour-stroke)" stroke-width="0.9"/>
      </svg>

      <div class="notes-layout">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <button class="btn-outline btn-sm" type="button" id="nBackHome">← 返回总览</button>
            <span class="mono" style="font-size:10px;color:var(--ink-soft)">PRINTWORKS // 动态海报印版</span>
          </div>
          <h1 class="notes-title" id="nTitle">同学 #01</h1>
          <div class="notes-meta">
            <span class="tag-num" id="nNum">01</span>
            <span id="nUnit">UNIT-01</span>
            <span id="nPrivacyTag">· 强制隐私占位</span>
          </div>
          <p class="notes-desc" id="nDesc"></p>

          <div class="notes-param-box">
            <div class="notes-param-head">
              <span class="mono" id="nParamLabel">印版参数 · 倾角</span>
              <b class="mono" id="nParamVal">50°</b>
            </div>
            <input type="range" id="nParamRange" class="section-slider" min="0" max="100" value="66">
          </div>

          <div class="notes-search">
            <span class="mono" style="font-size:9.5px;opacity:.6">FIND</span>
            <input type="search" id="nSearch" placeholder="按编号 / 呼号 / 模板搜索">
          </div>
          <div class="notes-group-row" id="nGroups"></div>
          <div class="notes-actions">
            <button class="btn-dark btn-sm" type="button" id="nLoupeBtn">放大检视</button>
            <button class="btn-outline btn-sm" type="button" id="nSplitBtn">拆分印版</button>
            <button class="btn-accent btn-sm" type="button" id="nStoryBtn">查看故事</button>
            <button class="btn-outline btn-sm" type="button" id="nProfileBtn">工牌档案</button>
          </div>
        </div>

        <div class="poster-deck" id="nDeck" aria-label="瑞士国际主义动态海报堆"></div>
      </div>

      <div class="notes-strip-wrap">
        <button class="notes-strip-arrow" type="button" id="nStripPrev" aria-label="向左滚动编号条">‹</button>
        <div class="notes-strip" id="nStrip" role="tablist" aria-label="成员快速切换（共59人，支持滚轮横向滚动）"></div>
        <button class="notes-strip-arrow" type="button" id="nStripNext" aria-label="向右滚动编号条">›</button>
      </div>
    </section>
  `;

  const strip = container.querySelector('#nStrip');
  const deck = container.querySelector('#nDeck');
  const paramRange = container.querySelector('#nParamRange');
  const paramLabel = container.querySelector('#nParamLabel');
  const paramValEl = container.querySelector('#nParamVal');
  let stripListKey = '';

  const renderGroups = () => {
    const gEl = container.querySelector('#nGroups');
    gEl.innerHTML = GROUPS.map(([id, label]) => `<button type="button" class="notes-group-btn ${activeGroup === id ? 'active' : ''}" data-g="${id}">${label}</button>`).join('');
    gEl.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      activeGroup = b.dataset.g; activeIdx = 0; renderGroups(); renderDeck();
    }));
  };

  const syncParamUi = themeIdx => {
    const t = POSTER_THEMES[themeIdx];
    const val = paramValues[themeIdx];
    paramLabel.textContent = `印版参数 · ${t.control} (${t.word})`;
    paramValEl.textContent = t.format(val);
    paramRange.value = String(val);
  };

  const renderDeck = () => {
    const list = getFiltered();
    if (!list.length) {
      deck.innerHTML = `<div class="mono" style="opacity:.6">NO MATCH</div>`;
      strip.innerHTML = ''; stripListKey = '';
      return;
    }
    if (activeIdx >= list.length) activeIdx = 0;
    const cur = list[activeIdx];
    const tIdx = (cur.slot - 1) % POSTER_THEMES.length;
    const theme = POSTER_THEMES[tIdx];

    container.querySelector('#nTitle').textContent = cur.displayName;
    container.querySelector('#nNum').textContent = cur.num;
    container.querySelector('#nUnit').textContent = `${cur.unit} · ${theme.word}`;
    container.querySelector('#nPrivacyTag').textContent = '· 强制隐私占位（未获班级同意前）';
    container.querySelector('#nDesc').textContent = splitMode
      ? '三色印版已展开：底纸网格 / 主色参数图形 / 专色标版。点击印版可全屏放大检视。'
      : `采用「${theme.label} / ${theme.word}」动态印版，点击海报可全屏放大缩放。`;
    syncParamUi(tIdx);
    const splitBtn = container.querySelector('#nSplitBtn');
    if (splitBtn) {
      splitBtn.textContent = splitMode ? '合拢印版' : '拆分印版';
      splitBtn.classList.toggle('is-active-blue', splitMode);
    }

    if (splitMode) {
      deck.classList.add('is-split');
      deck.innerHTML = renderPosterPlatesHTML(cur, cur.slot - 1, paramValues[tIdx]);
      const p3d = deck.querySelector('#nPlates3d');
      p3d?.addEventListener('pointermove', ev => {
        const r = p3d.getBoundingClientRect();
        const nx = (ev.clientX - r.left) / Math.max(1, r.width) - 0.5;
        const ny = (ev.clientY - r.top) / Math.max(1, r.height) - 0.5;
        p3d.style.setProperty('--py', `${(-20 + nx * 16).toFixed(1)}deg`);
        p3d.style.setProperty('--px', `${(10 - ny * 12).toFixed(1)}deg`);
      });
      p3d?.addEventListener('click', () => openPosterLightbox(cur, true));
    } else {
      deck.classList.remove('is-split');
      const windowOffsets = [-1, 0, 1, 2, 3];
      deck.innerHTML = windowOffsets
        .map(off => {
          const i = (activeIdx + off + list.length) % list.length;
          return { m: list[i], i, off };
        })
        .filter((v, pos, arr) => arr.findIndex(x => x.i === v.i) === pos)
        .map(({ m, i, off }) => {
          const ti = (m.slot - 1) % POSTER_THEMES.length;
          return buildPosterHTML(m, m.slot - 1, { extraAttr: `data-i="${i}" data-off="${off}"`, paramVal: paramValues[ti] });
        })
        .join('');

      deck.querySelectorAll('.poster').forEach(el => {
        const off = Number(el.dataset.off);
        const i = Number(el.dataset.i);
        if (off === 0) {
          el.style.transform = 'translate3d(0,0,0) rotate(-1.5deg) scale(1)';
          el.style.opacity = '1'; el.style.zIndex = '20';
        } else if (off > 0) {
          const deg = off === 1 ? 3.0 : (off === 2 ? 6.5 : 9.2);
          el.style.transform = `translate3d(${off * 30}px,${off * 9}px,${-off * 34}px) rotate(${deg}deg) scale(${1 - off * 0.05})`;
          el.style.opacity = String(Math.max(0.24, 1 - off * 0.18));
          el.style.zIndex = String(20 - off);
        } else {
          el.style.transform = 'translate3d(-44px,16px,-120px) rotate(-7deg) scale(.86)';
          el.style.opacity = '0'; el.style.zIndex = '1';
        }
        el.addEventListener('click', () => {
          if (i === activeIdx) openPosterLightbox(list[i], false);
          else { activeIdx = i; playTick(820, 0.02); renderDeck(); }
        });
      });
    }

    const nextKey = `${activeGroup}|${searchQ}|${list.length}`;
    if (nextKey !== stripListKey) {
      stripListKey = nextKey;
      strip.innerHTML = list.map((m, i) => {
        const t = POSTER_THEMES[(m.slot - 1) % POSTER_THEMES.length];
        return `<button type="button" class="note-pill ${i === activeIdx ? 'active' : ''} ${m.highlight ? 'highlight' : ''}" data-i="${i}">
          <span class="swatch" style="background:${t.swatch}"></span>
          <span>${escapeHtml(m.num)} ${escapeHtml(m.isPlaceholder ? m.unit : m.displayName)}</span>
        </button>`;
      }).join('');
      strip.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        activeIdx = Number(b.dataset.i);
        playTick(840, 0.02);
        renderDeck();
      }));
    } else {
      strip.querySelectorAll('.note-pill').forEach((btn, i) => btn.classList.toggle('active', i === activeIdx));
    }
    const actBtn = strip.querySelector('.note-pill.active');
    actBtn?.scrollIntoView({ behavior: store.settings.reducedMotion ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
  };

  // Scrollable 59-strip: wheel vertical -> horizontal + arrow buttons
  strip.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      strip.scrollLeft += e.deltaY * 1.15;
    }
  }, { passive: false });
  container.querySelector('#nStripPrev').addEventListener('click', () => {
    strip.scrollBy({ left: -280, behavior: store.settings.reducedMotion ? 'auto' : 'smooth' });
  });
  container.querySelector('#nStripNext').addEventListener('click', () => {
    strip.scrollBy({ left: 280, behavior: store.settings.reducedMotion ? 'auto' : 'smooth' });
  });

  paramRange.addEventListener('input', e => {
    const list = getFiltered();
    const cur = list[activeIdx];
    if (!cur) return;
    const tIdx = (cur.slot - 1) % POSTER_THEMES.length;
    const t = POSTER_THEMES[tIdx];
    const val = Number(e.target.value);
    paramValues[tIdx] = val;
    paramValEl.textContent = t.format(val);
    const frontArt = deck.querySelector('.poster[data-off="0"] .poster-art');
    if (frontArt) frontArt.innerHTML = renderPosterArtSvg(t.key, val);
    const plateArt = deck.querySelector('.plate-art-slot');
    if (plateArt) plateArt.innerHTML = renderPosterArtSvg(t.key, val);
  });

  // Full-Viewport Zoom Lightbox (normal poster OR 3-plate split view!)
  function openPosterLightbox(member, isSplit) {
    activeLightbox?.close?.();
    const tIdx = (member.slot - 1) % POSTER_THEMES.length;
    const theme = POSTER_THEMES[tIdx];
    const pVal = paramValues[tIdx];

    const lb = document.createElement('div');
    lb.className = `poster-lightbox ${store.settings.reducedMotion ? 'no-anim' : ''}`;
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', `${member.displayName} 海报放大检视`);
    lb.innerHTML = `
      <div class="plb-backdrop" data-close="1"></div>
      <header class="plb-bar">
        <div class="plb-title">
          <span class="tag-num">${member.num}</span>
          <strong>${escapeHtml(member.displayName)}</strong>
          <span class="mono" style="font-size:10px;opacity:.7">${escapeHtml(theme.word)}${isSplit ? ' · 三色印版拆分' : ''}</span>
        </div>
        <div class="plb-tools">
          <button type="button" class="plb-btn" id="plbZoomOut" aria-label="缩小">−</button>
          <span class="mono plb-zoom-pct" id="plbZoomPct">100%</span>
          <button type="button" class="plb-btn" id="plbZoomIn" aria-label="放大">＋</button>
          <button type="button" class="plb-btn" id="plbReset">还原</button>
          <button type="button" class="plb-btn plb-close" id="plbClose">关闭 [Esc]</button>
        </div>
      </header>
      <div class="plb-stage" id="plbStage" data-close="1">
        <div class="plb-canvas ${isSplit ? 'is-split' : ''}" id="plbCanvas">
          ${isSplit
            ? renderPosterPlatesHTML(member, member.slot - 1, pVal)
            : buildPosterHTML(member, member.slot - 1, { paramVal: pVal })}
        </div>
      </div>
      <div class="plb-hint mono">滚轮缩放 · 拖拽平移 · 双指捏合 · 双击放大/还原 · 点击背景或 Esc 关闭</div>
    `;
    document.body.appendChild(lb);

    const stageEl = lb.querySelector('#plbStage');
    const canvasEl = lb.querySelector('#plbCanvas');
    const pctEl = lb.querySelector('#plbZoomPct');
    let zoom = 1.0, tx = 0, ty = 0;
    const pointers = new Map();
    let pinchStartDist = 0, pinchStartZoom = 1, lastTap = 0;

    const applyXform = (animate = false) => {
      canvasEl.style.transition = (animate && !store.settings.reducedMotion) ? 'transform 220ms cubic-bezier(0.22,1,0.36,1)' : 'none';
      canvasEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${zoom.toFixed(3)})`;
      pctEl.textContent = `${Math.round(zoom * 100)}%`;
    };
    const setZoom = (next, animate = false) => {
      zoom = Math.max(0.75, Math.min(4.0, next));
      if (zoom <= 1.02) { tx = 0; ty = 0; }
      applyXform(animate);
    };

    // Animate in smoothly on next frame
    requestAnimationFrame(() => lb.classList.add('is-open'));

    stageEl.addEventListener('wheel', e => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      setZoom(zoom * factor, false);
    }, { passive: false });

    stageEl.addEventListener('dblclick', e => {
      if (e.target.closest('.plb-bar')) return;
      if (zoom > 1.35) setZoom(1.0, true);
      else setZoom(2.2, true);
    });

    stageEl.addEventListener('pointerdown', e => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        pinchStartZoom = zoom;
      }
      if (e.pointerType === 'touch') {
        const now = performance.now();
        if (now - lastTap < 280 && pointers.size === 1) {
          if (zoom > 1.35) setZoom(1.0, true); else setZoom(2.2, true);
        }
        lastTap = now;
      }
      try { stageEl.setPointerCapture?.(e.pointerId); } catch {}
    });
    stageEl.addEventListener('pointermove', e => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      if (pointers.size === 1) {
        tx += e.clientX - prev.x;
        ty += e.clientY - prev.y;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        applyXform(false);
      } else if (pointers.size === 2) {
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        setZoom(pinchStartZoom * (dist / pinchStartDist), false);
      }
    });
    const endPtr = e => { pointers.delete(e.pointerId); };
    stageEl.addEventListener('pointerup', endPtr);
    stageEl.addEventListener('pointercancel', endPtr);

    lb.querySelector('#plbZoomIn').addEventListener('click', () => setZoom(zoom + 0.35, true));
    lb.querySelector('#plbZoomOut').addEventListener('click', () => setZoom(zoom - 0.35, true));
    lb.querySelector('#plbReset').addEventListener('click', () => { tx = 0; ty = 0; setZoom(1.0, true); });

    const close = () => {
      window.removeEventListener('keydown', onKey);
      lb.remove();
      if (activeLightbox?.el === lb) activeLightbox = null;
    };
    const onKey = e => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    lb.querySelector('#plbClose').addEventListener('click', close);
    lb.addEventListener('click', e => {
      if (e.target.dataset?.close === '1' && Math.hypot(tx, ty) < 8) close();
    });
    // Also expose test/debug state on DOM dataset for CDP inspection
    lb.getZoomState = () => ({ zoom: Number(zoom.toFixed(2)), tx: Math.round(tx), ty: Math.round(ty), isSplit });
    activeLightbox = { el: lb, close };
  }

  const openStoryModal = async member => {
    const story = await fetchClassmateStory(member.apiName);
    let pages = Array.isArray(story.pages) ? [...story.pages] : [];
    let pageIdx = 0;
    const editable = canEditMember(member.apiName);
    const wrap = document.createElement('div');
    const draw = () => {
      const p = pages[pageIdx];
      wrap.innerHTML = `
        <div style="background:var(--dark);color:#fff;padding:18px;min-height:220px;display:grid;place-items:center;position:relative;margin-bottom:14px">
          ${p ? `<img src="${escapeHtml(p.image)}" alt="故事照片" style="max-height:260px;object-fit:contain">` : `<span class="mono" style="opacity:.65">强制隐私占位模式 · 已禁用占位编号写入</span>`}
          ${pages.length > 1 ? `<div style="position:absolute;bottom:10px;right:12px" class="tag-num">${pageIdx + 1} / ${pages.length}</div>` : ''}
        </div>
        <p style="margin:0 0 14px;font-size:13.5px;line-height:1.8;white-space:pre-wrap">${escapeHtml(p?.text || story.profile?.signature || '未获班级授权前，同学图文卡仅展示占位说明，不读取或写入线上真实姓名数据。')}</p>
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center">
          <div style="display:flex;gap:6px">
            ${pages.length > 1 ? `<button class="btn-outline btn-sm" type="button" id="stPrev">‹ 上一页</button><button class="btn-outline btn-sm" type="button" id="stNext">下一页 ›</button>` : ''}
          </div>
          ${editable
            ? `<div style="display:flex;gap:8px"><button class="btn-accent btn-sm" type="button" id="stEdit">编辑图文卡</button><button class="btn-danger btn-sm" type="button" id="stDelete">删除故事</button></div>`
            : `<span class="mono" style="font-size:9.5px;color:var(--ink-soft)">只读占位（防止 UNIT-* 污染线上库）</span>`}
        </div>
      `;
      wrap.querySelector('#stPrev')?.addEventListener('click', () => { pageIdx = (pageIdx - 1 + pages.length) % pages.length; draw(); });
      wrap.querySelector('#stNext')?.addEventListener('click', () => { pageIdx = (pageIdx + 1) % pages.length; draw(); });
      wrap.querySelector('#stEdit')?.addEventListener('click', () => openStoryEditor(member, pages, u => { pages = u; pageIdx = 0; draw(); }));
      wrap.querySelector('#stDelete')?.addEventListener('click', async () => {
        if (!await confirmDialog(`确定删除 ${member.displayName} 的故事卡吗？`, '删除故事')) return;
        try { await deleteClassmateStory(member.apiName); pages = []; draw(); toast('已删除'); } catch (err) { toast(err.message); }
      });
    };
    draw();
    openDialog({ title: `${member.displayName} · 同学故事卡`, badge: member.num, content: wrap });
  };

  const openStoryEditor = (member, existingPages, onSaved) => {
    const form = document.createElement('form');
    form.innerHTML = `<div id="csePages"></div><div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn-outline btn-sm" type="button" id="cseAdd">＋ 添加一页</button><button class="btn-accent btn-sm" type="submit">保存 »</button></div><p class="acct-msg err" id="cseStatus"></p>`;
    const root = form.querySelector('#csePages');
    const urls = [];
    const handle = openDialog({ title: `编辑 ${member.displayName}`, badge: 'EDIT', content: form, onClose: () => urls.forEach(u => URL.revokeObjectURL(u)) });
    const add = (pg = {}) => {
      if (root.children.length >= 12) return;
      const d = document.createElement('div');
      d.className = 'ed-page'; d.dataset.image = pg.image || ''; d._file = null;
      d.innerHTML = `<div class="ed-page-head"><span class="tag-num">PAGE ${root.children.length + 1}</span><button type="button" class="btn-danger btn-sm" data-rm>移除</button></div><img class="ed-preview" ${pg.image ? `src="${escapeHtml(pg.image)}"` : 'hidden'}><input class="hud-input" type="file" accept="image/*" style="margin-bottom:8px"><textarea class="hud-textarea" rows="2" maxlength="600" required>${escapeHtml(pg.text || '')}</textarea>`;
      d.querySelector('input[type="file"]').addEventListener('change', async e => {
        const raw = e.target.files?.[0]; if (!raw) return;
        try { const c = await compressImageFile(raw); d._file = c; d.dataset.image = ''; const u = URL.createObjectURL(c); urls.push(u); const pr = d.querySelector('.ed-preview'); pr.src = u; pr.hidden = false; }
        catch (err) { form.querySelector('#cseStatus').textContent = err.message; }
      });
      d.querySelector('[data-rm]').addEventListener('click', () => { if (root.children.length > 1) d.remove(); });
      root.appendChild(d);
    };
    (existingPages.length ? existingPages : [{}]).forEach(add);
    form.querySelector('#cseAdd').addEventListener('click', () => add());
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const blocks = [...root.children];
      const fd = new FormData();
      fd.set('pageManifest', JSON.stringify(blocks.map(b => ({ image: b.dataset.image, text: b.querySelector('textarea').value.trim() }))));
      blocks.forEach((b, i) => { if (b._file) fd.set(`pageImage${i}`, b._file); });
      try { const res = await saveClassmateStory(member.apiName, fd); toast('已保存'); handle.close(); onSaved?.(res.pages || []); }
      catch (err) { form.querySelector('#cseStatus').textContent = err.message; }
    });
  };

  container.querySelector('#nBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#nSearch').addEventListener('input', e => { searchQ = e.target.value.trim(); activeIdx = 0; renderDeck(); });
  container.querySelector('#nLoupeBtn').addEventListener('click', () => { const cur = getFiltered()[activeIdx]; if (cur) openPosterLightbox(cur, splitMode); });
  container.querySelector('#nSplitBtn').addEventListener('click', () => {
    splitMode = !splitMode;
    playTick(splitMode ? 940 : 680, 0.03);
    renderDeck();
  });
  container.querySelector('#nStoryBtn').addEventListener('click', () => { const cur = getFiltered()[activeIdx]; if (cur) openStoryModal(cur); });
  container.querySelector('#nProfileBtn').addEventListener('click', () => { const cur = getFiltered()[activeIdx]; if (cur) navigate(`/profile/${encodeURIComponent(cur.apiName)}`); });

  const onKey = e => {
    if (activeLightbox || e.target?.matches?.('input,textarea,select')) return;
    const list = getFiltered(); if (!list.length) return;
    if (e.key === 'ArrowRight') { activeIdx = (activeIdx + 1) % list.length; renderDeck(); }
    if (e.key === 'ArrowLeft') { activeIdx = (activeIdx - 1 + list.length) % list.length; renderDeck(); }
  };
  const unsub = subscribe(async ev => { if (ev === 'privacy') { roster = await fetchRoster(true); activeIdx = 0; renderDeck(); } });
  window.addEventListener('keydown', onKey);
  renderGroups();
  renderDeck();

  return () => {
    activeLightbox?.close?.();
    unsub();
    window.removeEventListener('keydown', onKey);
  };
}

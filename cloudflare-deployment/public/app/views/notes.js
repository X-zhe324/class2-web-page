/**
 * Classmate Notes — 8 Swiss Parametric Poster Templates + Halftone Compass Backdrop
 * Fixes Claude P1-31 (toggle .active without rebuilding 59 buttons) & P1-21 (escapeHtml).
 */
import { fetchRoster, fetchClassmateStory, saveClassmateStory, deleteClassmateStory, compressImageFile } from '../api.js';
import { store, subscribe, canEditMember, playTick } from '../store.js';
import { openDialog, confirmDialog, toast, escapeHtml } from '../ui/dialog.js';
import { POSTER_THEMES, buildPosterHTML } from '../ui/poster-templates.js';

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
    <section class="notes-view dot-grid" aria-label="同学手记">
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
            <span class="mono" style="font-size:10px;color:var(--ink-soft)">NOTES // POSTER ARCHIVE</span>
          </div>
          <h1 class="notes-title" id="nTitle">同学 #01</h1>
          <div class="notes-meta">
            <span class="tag-num" id="nNum">01</span>
            <span id="nUnit">UNIT-01</span>
            <span id="nPrivacyTag">· 强制隐私占位</span>
          </div>
          <p class="notes-desc" id="nDesc"></p>

          <div class="notes-search">
            <span class="mono" style="font-size:9.5px;opacity:.6">FIND</span>
            <input type="search" id="nSearch" placeholder="按编号 / 呼号 / 模板搜索">
          </div>
          <div class="notes-group-row" id="nGroups"></div>
          <div class="notes-actions">
            <button class="btn-dark btn-sm" type="button" id="nLoupeBtn">放大检视</button>
            <button class="btn-accent btn-sm" type="button" id="nStoryBtn">查看故事</button>
            <button class="btn-outline btn-sm" type="button" id="nProfileBtn">工牌档案</button>
          </div>
        </div>

        <div class="poster-deck" id="nDeck" aria-label="瑞士国际主义海报叠放堆"></div>
      </div>

      <div class="notes-strip" id="nStrip" role="tablist" aria-label="成员快速切换"></div>
    </section>
  `;

  const strip = container.querySelector('#nStrip');
  const deck = container.querySelector('#nDeck');
  let stripListKey = '';

  const renderGroups = () => {
    const gEl = container.querySelector('#nGroups');
    gEl.innerHTML = GROUPS.map(([id, label]) => `<button type="button" class="notes-group-btn ${activeGroup === id ? 'active' : ''}" data-g="${id}">${label}</button>`).join('');
    gEl.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      activeGroup = b.dataset.g; activeIdx = 0; renderGroups(); renderDeck();
    }));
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
    const theme = POSTER_THEMES[(cur.slot - 1) % POSTER_THEMES.length];

    container.querySelector('#nTitle').textContent = cur.displayName;
    container.querySelector('#nNum').textContent = cur.num;
    container.querySelector('#nUnit').textContent = `${cur.unit} · ${theme.word}`;
    container.querySelector('#nPrivacyTag').textContent = '· 强制隐私占位（未获班级同意前）';
    container.querySelector('#nDesc').textContent = `采用「${theme.label} / ${theme.word}」瑞士国际主义参数化海报模板占位，保护 59 位同学个人信息。`;

    // Layered tilted stack: -1.5° / +3° / +6.5°
    const windowOffsets = [-1, 0, 1, 2, 3];
    deck.innerHTML = windowOffsets
      .map(off => {
        const i = (activeIdx + off + list.length) % list.length;
        return { m: list[i], i, off };
      })
      .filter((v, pos, arr) => arr.findIndex(x => x.i === v.i) === pos)
      .map(({ m, i, off }) => buildPosterHTML(m, m.slot - 1, { extraAttr: `data-i="${i}" data-off="${off}"` }))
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
        if (i === activeIdx) openLoupe(list[i]);
        else { activeIdx = i; playTick(820, 0.02); renderDeck(); }
      });
    });

    // Only rebuild strip buttons when filtered list changes (P1-31 fix!)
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
      strip.querySelectorAll('.note-pill').forEach((btn, i) => {
        const isAct = i === activeIdx;
        btn.classList.toggle('active', isAct);
        if (isAct) btn.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'center' });
      });
    }
  };

  const openLoupe = async member => {
    const story = await fetchClassmateStory(member.apiName);
    const photoUrl = (!member.isPlaceholder && story.pages?.[0]?.image) ? story.pages[0].image : '';
    const handle = openDialog({
      title: `${member.displayName} — 海报检视（移动鼠标放大）`,
      badge: 'LOUPE',
      content: `<div class="loupe-wrap" id="v2LoupeWrap">${buildPosterHTML(member, member.slot - 1, { photoUrl, signature: story.profile?.signature || '' })}<div class="loupe-lens" id="v2LoupeLens"></div></div>`,
    });
    handle.bodyEl.style.padding = '0';
    const wrap = handle.el.querySelector('#v2LoupeWrap');
    const lens = handle.el.querySelector('#v2LoupeLens');
    wrap.addEventListener('pointermove', e => {
      const r = wrap.getBoundingClientRect();
      lens.style.left = `${e.clientX - r.left - 60}px`;
      lens.style.top = `${e.clientY - r.top - 60}px`;
      lens.style.opacity = '1';
    });
    wrap.addEventListener('pointerleave', () => { lens.style.opacity = '0'; });
  };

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
  container.querySelector('#nLoupeBtn').addEventListener('click', () => { const cur = getFiltered()[activeIdx]; if (cur) openLoupe(cur); });
  container.querySelector('#nStoryBtn').addEventListener('click', () => { const cur = getFiltered()[activeIdx]; if (cur) openStoryModal(cur); });
  container.querySelector('#nProfileBtn').addEventListener('click', () => { const cur = getFiltered()[activeIdx]; if (cur) navigate(`/profile/${encodeURIComponent(cur.apiName)}`); });

  const onKey = e => {
    if (e.target?.matches?.('input,textarea,select')) return;
    const list = getFiltered(); if (!list.length) return;
    if (e.key === 'ArrowRight') { activeIdx = (activeIdx + 1) % list.length; renderDeck(); }
    if (e.key === 'ArrowLeft') { activeIdx = (activeIdx - 1 + list.length) % list.length; renderDeck(); }
  };
  const unsub = subscribe(async ev => { if (ev === 'privacy') { roster = await fetchRoster(true); activeIdx = 0; renderDeck(); } });
  window.addEventListener('keydown', onKey);
  renderGroups();
  renderDeck();

  return () => { unsub(); window.removeEventListener('keydown', onKey); };
}

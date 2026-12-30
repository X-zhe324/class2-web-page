import { CONFIG } from '../config.js';
import {
  fetchRoster,
  fetchClassmateStory,
  saveClassmateStory,
  deleteClassmateStory,
  saveClassmateProfile,
  deleteClassmateProfile,
  compressImageFile,
} from '../api.js';
import { store, subscribe, canEditMember, playTick } from '../store.js';
import { openDialog, confirmDialog, toast, escapeHtml } from '../ui/dialog.js';

const TRACK_COUNT = 6;

export async function renderEntryView(container, { navigate }) {
  let roster = await fetchRoster(true);
  let rafId = 0;
  let lastT = 0;
  const offsets = new Array(TRACK_COUNT).fill(0);

  container.innerHTML = `
    <section class="entry-view dot-grid" aria-label="班级回忆启程页">
      <div class="entry-top">
        <button class="btn-outline btn-sm" type="button" data-go="/home">← 返回总览</button>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-outline btn-sm" type="button" data-go="/notes">同学手记 ↗</button>
          <button class="btn-outline btn-sm" type="button" data-go="/archive">活动档案 ↗</button>
        </div>
      </div>

      <div class="entry-marquee-layer" id="entryMarquee" aria-label="59 位同学姓名弹幕轨道"></div>

      <div class="entry-center-card">
        <img class="entry-emblem" src="/assets/svg/emblem-cs2.svg" alt="CS·2 班徽">
        <div class="mono" style="font-size:10px;color:var(--accent);letter-spacing:.14em;margin-bottom:6px">BRANCH 01 // MEMORIES</div>
        <h1>班级回忆</h1>
        <p>${CONFIG.brandSubtitle} · ${CONFIG.brandEn}<br>点击背景轨道中的任意呼号/姓名，翻阅 TA 的图文故事卡与个人介绍。</p>
        <span class="unofficial-pill" style="margin-bottom:14px">${CONFIG.unofficialNotice}</span>
        <div class="entry-cta-group">
          <button class="btn-accent" type="button" id="entryDepartBtn">启程 · 进入 3D 照片球 »</button>
          <button class="btn-outline btn-sm" type="button" data-go="/notes">杂志海报</button>
        </div>
      </div>
    </section>
  `;

  const layer = container.querySelector('#entryMarquee');

  const buildTracks = () => {
    const tracks = Array.from({ length: TRACK_COUNT }, () => []);
    roster.forEach((m, i) => tracks[i % TRACK_COUNT].push(m));
    layer.innerHTML = tracks.map((items, tIdx) => {
      const chips = items.map(m => `
        <button
          type="button"
          class="entry-name-chip ${m.highlight ? 'is-featured' : ''}"
          data-member="${escapeHtml(m.apiName)}"
          title="${escapeHtml(m.displayName)}"
        >${escapeHtml(m.isPlaceholder ? m.displayName : m.displayName)}</button>
      `).join('');
      return `<div class="entry-track-row" data-t="${tIdx}">${chips}${chips}</div>`;
    }).join('');

    layer.querySelectorAll('[data-member]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = roster.find(x => x.apiName === btn.dataset.member);
        if (m) openMemberStoryDialog(m);
      });
    });
  };

  buildTracks();

  const rowEls = () => [...layer.querySelectorAll('.entry-track-row')];
  const tick = now => {
    if (!lastT) lastT = now;
    const dt = Math.min(48, now - lastT);
    lastT = now;
    rowEls().forEach((row, i) => {
      const half = row.scrollWidth / 2;
      if (half > 0) {
        const speed = 0.032; // Uniform calm speed matching spec
        offsets[i] = (offsets[i] + dt * speed) % half;
        const shift = -offsets[i] - (i % 2 === 1 ? half * 0.25 : 0);
        row.style.transform = `translate3d(${shift}px,0,0)`;
      }
    });
    rafId = requestAnimationFrame(tick);
  };

  const syncMotion = () => {
    cancelAnimationFrame(rafId); rafId = 0; lastT = 0;
    if (store.settings.marquee && !store.settings.reducedMotion && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    } else {
      rowEls().forEach(row => { row.style.transform = 'translate3d(0,0,0)'; });
    }
  };
  syncMotion();

  const openMemberStoryDialog = async (member) => {
    const story = await fetchClassmateStory(member.apiName);
    let pages = Array.isArray(story.pages) ? [...story.pages] : [];
    const profile = story.profile && typeof story.profile === 'object' ? { ...story.profile } : {};
    let pageIdx = 0;
    const editable = canEditMember(member.apiName);

    const wrap = document.createElement('div');
    const draw = () => {
      const p = pages[pageIdx];
      wrap.innerHTML = `
        <div class="story-stack-stage">
          ${pages.length > 1 ? '<div class="story-card-ghost g2"></div><div class="story-card-ghost g1"></div>' : ''}
          ${pages.length > 1 ? '<button class="story-arrow-btn prev" type="button" id="esPrev" aria-label="上一页">‹</button>' : ''}
          <div class="story-card-active" id="esCard">
            ${p
              ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(member.displayName)} 第 ${pageIdx + 1} 页">`
              : `<div class="mono" style="padding:48px 28px;color:rgba(233,238,245,.68);text-align:center">暂无图文故事${editable ? '（点击「编辑图文卡」新增）' : ''}</div>`}
          </div>
          ${pages.length > 1 ? '<button class="story-arrow-btn next" type="button" id="esNext" aria-label="下一页">›</button>' : ''}
          ${pages.length > 1 ? `<div class="tag-num" style="position:absolute;right:12px;bottom:10px;z-index:7">${pageIdx + 1} / ${pages.length}</div>` : ''}
        </div>
        <p style="margin:0 0 14px;font-size:13.5px;line-height:1.8;white-space:pre-wrap">${escapeHtml(p?.text || profile.signature || (member.isPlaceholder ? '当前为隐私占位模式，未获班级同意前不展示真名与个人照片。' : '还没有写下故事。'))}</p>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn-outline btn-sm" type="button" id="esDetail">了解详情</button>
            <button class="btn-outline btn-sm" type="button" id="esGoBadge">打开工牌 ↗</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${editable
              ? `<button class="btn-accent btn-sm" type="button" id="esEdit">编辑图文卡</button>
                 <button class="btn-danger btn-sm" type="button" id="esDelStory">删除故事</button>`
              : `<span class="mono" style="font-size:9.5px;color:var(--ink-soft)">仅本人或管理员可编辑</span>`}
          </div>
        </div>
      `;

      const flipTo = (next, dir) => {
        if (pages.length < 2) return;
        const card = wrap.querySelector('#esCard');
        if (card && !store.settings.reducedMotion) {
          card.classList.add(dir > 0 ? 'fly-next' : 'fly-prev');
          setTimeout(() => { pageIdx = (next + pages.length) % pages.length; draw(); }, 180);
        } else {
          pageIdx = (next + pages.length) % pages.length; draw();
        }
      };
      wrap.querySelector('#esPrev')?.addEventListener('click', () => flipTo(pageIdx - 1, -1));
      wrap.querySelector('#esNext')?.addEventListener('click', () => flipTo(pageIdx + 1, 1));
      wrap.querySelector('#esGoBadge').addEventListener('click', () => { h.close(); navigate(`/profile/${encodeURIComponent(member.apiName)}`); });
      wrap.querySelector('#esDetail').addEventListener('click', () => openProfileDialog(member, profile, editable));
      wrap.querySelector('#esEdit')?.addEventListener('click', () => openStoryEditDialog(member, pages, nextPages => { pages = nextPages; pageIdx = 0; draw(); }));
      wrap.querySelector('#esDelStory')?.addEventListener('click', async () => {
        const ok = await confirmDialog(`确定删除 ${member.displayName} 的整张图文故事卡吗？`, '删除故事卡');
        if (!ok) return;
        try { await deleteClassmateStory(member.apiName); pages = []; pageIdx = 0; toast('故事卡已删除'); draw(); }
        catch (err) { toast(err.message || '删除失败'); }
      });
    };

    draw();
    const h = openDialog({ title: `${member.displayName} · 同学故事卡`, badge: member.num, content: wrap });
  };

  const openProfileDialog = (member, profile, editable) => {
    const body = document.createElement('div');
    const draw = () => {
      body.innerHTML = `
        <dl class="member-profile-dl">
          ${CONFIG.profileFields.map(([k, label]) => `<dt>${label}</dt><dd>${escapeHtml(profile[k] || '—')}</dd>`).join('')}
        </dl>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;flex-wrap:wrap">
          ${editable
            ? `<button class="btn-danger btn-sm" type="button" id="epClear">删除个人介绍卡</button>
               <button class="btn-accent btn-sm" type="button" id="epEdit">编辑个人介绍 »</button>`
            : `<span class="mono" style="font-size:9.5px;color:var(--ink-soft)">只读查看（需本人或管理员权限编辑）</span>`}
        </div>
      `;
      body.querySelector('#epClear')?.addEventListener('click', async () => {
        const ok = await confirmDialog(`确认清空 ${member.displayName} 的个人介绍卡吗？图文故事和照片将保留。`, '删除个人介绍卡');
        if (!ok) return;
        try {
          await deleteClassmateProfile(member.apiName);
          Object.keys(profile).forEach(k => delete profile[k]);
          toast('个人介绍卡已清空'); draw();
        } catch (err) { toast(err.message || '操作失败'); }
      });
      body.querySelector('#epEdit')?.addEventListener('click', () => {
        const form = document.createElement('form');
        form.innerHTML = `
          <div class="acct-grid-2">
            ${CONFIG.profileFields.map(([k, label, type]) => `
              <div class="hud-field" style="${type === 'textarea' ? 'grid-column:1 / -1' : ''}">
                <label>${label}</label>
                ${type === 'textarea'
                  ? `<textarea class="hud-textarea" name="${k}" rows="2" maxlength="600">${escapeHtml(profile[k] || '')}</textarea>`
                  : `<input class="hud-input" name="${k}" type="${type}" maxlength="600" value="${escapeHtml(profile[k] || '')}">`}
              </div>`).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px">
            <button class="btn-outline btn-sm" type="button" data-dialog-close>取消</button>
            <button class="btn-accent btn-sm" type="submit">保存个人介绍 »</button>
          </div>
        `;
        const eh = openDialog({ title: `编辑 ${member.displayName} 个人介绍`, badge: 'EDIT', content: form });
        form.addEventListener('submit', async e => {
          e.preventDefault();
          const next = Object.fromEntries(CONFIG.profileFields.map(([k]) => [k, String(form.elements[k]?.value || '').trim()]));
          try {
            const res = await saveClassmateProfile(member.apiName, next);
            Object.assign(profile, res.profile || next);
            toast('个人介绍已保存'); eh.close(); draw();
          } catch (err) { toast(err.message || '保存失败'); }
        });
      });
    };
    draw();
    openDialog({ title: `${member.displayName} · 个人介绍`, badge: member.num, content: body });
  };

  const openStoryEditDialog = (member, existingPages, onSaved) => {
    const form = document.createElement('form');
    form.innerHTML = `<div id="eePages"></div><div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn-outline btn-sm" type="button" id="eeAdd">＋ 添加一页</button><button class="btn-accent btn-sm" type="submit">保存图文卡 »</button></div><p class="acct-msg err" id="eeErr"></p>`;
    const root = form.querySelector('#eePages');
    const urls = [];
    const eh = openDialog({ title: `编辑 ${member.displayName} 图文卡`, badge: 'EDIT', content: form, onClose: () => urls.forEach(u => URL.revokeObjectURL(u)) });

    const add = (pg = {}) => {
      if (root.children.length >= 12) return;
      const d = document.createElement('div');
      d.className = 'ed-page'; d.dataset.image = pg.image || ''; d._file = null;
      d.innerHTML = `
        <div class="ed-page-head"><span class="tag-num">PAGE ${root.children.length + 1}</span><button type="button" class="btn-danger btn-sm" data-rm>移除此页</button></div>
        <img class="ed-preview" ${pg.image ? `src="${escapeHtml(pg.image)}"` : 'hidden'}>
        <input class="hud-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" style="margin-bottom:8px">
        <textarea class="hud-textarea" rows="2" maxlength="600" required placeholder="输入这一页的故事文字">${escapeHtml(pg.text || '')}</textarea>
      `;
      const fi = d.querySelector('input[type="file"]');
      const pr = d.querySelector('.ed-preview');
      fi.addEventListener('change', async () => {
        const raw = fi.files?.[0]; if (!raw) return;
        try {
          const c = await compressImageFile(raw);
          d._file = c; d.dataset.image = '';
          const u = URL.createObjectURL(c); urls.push(u); pr.src = u; pr.hidden = false;
        } catch (err) { form.querySelector('#eeErr').textContent = err.message; }
      });
      d.querySelector('[data-rm]').addEventListener('click', () => { if (root.children.length > 1) d.remove(); });
      root.appendChild(d);
    };
    (existingPages.length ? existingPages : [{}]).forEach(add);
    form.querySelector('#eeAdd').addEventListener('click', () => add());
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const blocks = [...root.children];
      const fd = new FormData();
      fd.set('pageManifest', JSON.stringify(blocks.map(b => ({ image: b.dataset.image, text: b.querySelector('textarea').value.trim() }))));
      blocks.forEach((b, i) => { if (b._file) fd.set(`pageImage${i}`, b._file); });
      try {
        const res = await saveClassmateStory(member.apiName, fd);
        toast('图文卡已保存'); eh.close(); onSaved?.(res.pages || []);
      } catch (err) { form.querySelector('#eeErr').textContent = err.message; }
    });
  };

  container.querySelector('#entryDepartBtn').addEventListener('click', () => { playTick(1020); navigate('/sphere'); });
  container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));

  const unsub = subscribe(async ev => {
    if (ev === 'settings') syncMotion();
    if (ev === 'privacy') { roster = await fetchRoster(true); buildTracks(); syncMotion(); }
  });
  document.addEventListener('visibilitychange', syncMotion);

  return () => {
    cancelAnimationFrame(rafId);
    unsub();
    document.removeEventListener('visibilitychange', syncMotion);
  };
}

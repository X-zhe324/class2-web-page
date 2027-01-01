/**
 * Class Memories Entry (#/entry) — Calm low-contrast slate-blue 6-track marquee
 * with cached scrollWidth per row (Claude P1-27 fix) & HUD corner-crop central card.
 */
import { CONFIG } from '../config.js';
import { fetchRoster, fetchClassmateStory } from '../api.js';
import { store, subscribe, playTick } from '../store.js';
import { openDialog, escapeHtml } from '../ui/dialog.js';

const TRACK_COUNT = 6;

export async function renderEntryView(container, { navigate }) {
  let roster = await fetchRoster(true);
  let rafId = 0;
  let lastT = 0;
  let cachedRows = [];
  let cachedHalf = [];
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

      <div class="entry-marquee-layer" id="entryMarquee" aria-label="59 位同学占位呼号轨道"></div>

      <div class="entry-center-card hud-crop-card">
        <span class="hc tl"></span><span class="hc tr"></span><span class="hc bl"></span><span class="hc br"></span>
        <img class="entry-emblem" src="/assets/svg/emblem-cs2.svg" alt="CS·2 班徽">
        <h1>班级回忆</h1>
        <p>${CONFIG.brandSubtitle} · ${CONFIG.brandEn}<br>点击背景轨道中的呼号可预览占位卡片，点击启程进入 3D 照片球。</p>
        <div class="entry-cta-group">
          <button class="btn-accent" type="button" id="entryDepartBtn">启程 · 进入 3D 照片球 »</button>
          <button class="btn-outline btn-sm" type="button" data-go="/notes">杂志海报</button>
        </div>
      </div>
    </section>
  `;

  const layer = container.querySelector('#entryMarquee');

  const measureRows = () => {
    cachedRows = [...layer.querySelectorAll('.entry-track-row')];
    cachedHalf = cachedRows.map(r => r.scrollWidth / 2);
  };

  const buildTracks = () => {
    const tracks = Array.from({ length: TRACK_COUNT }, () => []);
    roster.forEach((m, i) => tracks[i % TRACK_COUNT].push(m));
    layer.innerHTML = tracks.map((items, tIdx) => {
      const chips = items.map(m => `
        <button type="button" class="entry-name-chip ${m.highlight ? 'is-featured' : ''}" data-member="${escapeHtml(m.apiName)}" title="${escapeHtml(m.displayName)}">${escapeHtml(m.displayName)}</button>
      `).join('');
      return `<div class="entry-track-row" data-t="${tIdx}">${chips}${chips}</div>`;
    }).join('');
    layer.querySelectorAll('[data-member]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = roster.find(x => x.apiName === btn.dataset.member);
        if (m) openMemberCard(m);
      });
    });
    measureRows();
  };

  const openMemberCard = async member => {
    const story = await fetchClassmateStory(member.apiName);
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="story-stack-stage">
        <div class="mono" style="padding:36px 24px;color:rgba(233,238,245,.72);text-align:center">强制隐私占位模式 · ${escapeHtml(member.unit)}</div>
      </div>
      <p style="margin:0 0 14px;font-size:13.5px;line-height:1.8">${escapeHtml(story.profile?.signature || '未获班级授权前，不展示真实姓名、照片或写入占位数据至线上数据库。')}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn-outline btn-sm" type="button" id="emGoBadge">打开工牌档案 ↗</button>
        <button class="btn-dark btn-sm" type="button" id="emGoNotes">查看杂志海报</button>
      </div>
    `;
    const h = openDialog({ title: `${member.displayName} · 席位预览`, badge: member.num, content: wrap });
    wrap.querySelector('#emGoBadge').addEventListener('click', () => { h.close(); navigate(`/profile/${encodeURIComponent(member.apiName)}`); });
    wrap.querySelector('#emGoNotes').addEventListener('click', () => { h.close(); navigate(`/notes/${encodeURIComponent(member.apiName)}`); });
  };

  buildTracks();

  const tick = now => {
    if (!lastT) lastT = now;
    const dt = Math.min(48, now - lastT); lastT = now;
    for (let i = 0; i < cachedRows.length; i++) {
      const half = cachedHalf[i];
      if (half > 0) {
        offsets[i] = (offsets[i] + dt * 0.028) % half;
        const shift = -offsets[i] - (i % 2 === 1 ? half * 0.25 : 0);
        cachedRows[i].style.transform = `translate3d(${shift.toFixed(1)}px,0,0)`;
      }
    }
    rafId = requestAnimationFrame(tick);
  };

  const syncMotion = () => {
    cancelAnimationFrame(rafId); rafId = 0; lastT = 0;
    if (store.settings.marquee && !store.settings.reducedMotion && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    } else {
      cachedRows.forEach(r => { r.style.transform = 'translate3d(0,0,0)'; });
    }
  };
  syncMotion();

  container.querySelector('#entryDepartBtn').addEventListener('click', () => { playTick(1020); navigate('/sphere'); });
  container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));

  const unsub = subscribe(ev => { if (ev === 'settings') syncMotion(); });
  document.addEventListener('visibilitychange', syncMotion);
  window.addEventListener('resize', measureRows, { passive: true });

  return () => {
    cancelAnimationFrame(rafId);
    unsub();
    document.removeEventListener('visibilitychange', syncMotion);
    window.removeEventListener('resize', measureRows);
  };
}

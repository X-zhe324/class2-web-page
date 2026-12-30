import { CONFIG } from '../config.js';
import { fetchActivities, fetchRoster, fetchClassmateStory, saveClassmateProfile, deleteClassmateProfile } from '../api.js';
import { store, canEditMember, playTick } from '../store.js';
import { openDialog, confirmDialog, toast, escapeHtml } from '../ui/dialog.js';

export async function renderProfileView(container, { param, navigate }) {
  const [activities, roster] = await Promise.all([fetchActivities(), fetchRoster(true)]);
  const member = param ? roster.find(m => m.apiName === param || m.unit === param) : null;
  let memberStory = member ? await fetchClassmateStory(member.apiName) : null;
  let theme = 'yellow'; // 'yellow' | 'dark'
  let flipped = false;

  const badgeTitle = member ? member.displayName : CONFIG.brand;
  const badgeCode = member ? member.unit : 'USTC · CS 2026 · CLASS 2';

  container.innerHTML = `
    <section class="profile-view" id="pView" aria-label="班级与个人工牌档案">
      <div class="profile-bg-word" aria-hidden="true">${CONFIG.brand}</div>

      <div class="profile-head">
        <button class="btn-outline btn-sm" type="button" id="pBackHome">← 返回总览</button>
        <span class="tag-num">${member ? member.num : '04'}</span>
        <strong style="font-size:18px;letter-spacing:.06em">${member ? `个人档案 · ${escapeHtml(member.displayName)}` : '班级档案'}</strong>
      </div>

      <div class="lanyard-anchor" id="pAnchor" aria-label="可拖动摆动与点击翻面的工牌">
        <div class="lanyard-strap" aria-hidden="true"></div>
        <div class="lanyard-clip" aria-hidden="true"></div>
        <div class="badge-flip-scene">
          <div class="badge-card" id="pBadgeCard">
            <div class="badge-face">
              <div class="badge-art-wrap">
                <img src="/assets/renders/badge-art.webp" srcset="/assets/renders/badge-art.webp 1x, /assets/renders/badge-art@2x.webp 2x" alt="工业等高线工牌艺术插画">
                <img class="badge-emblem-overlay" src="/assets/svg/emblem-cs2.svg" alt="CS·2 班徽">
              </div>
              <div class="badge-front-body">
                <div class="mono" style="font-size:9px;color:rgba(22,24,27,.62)">${escapeHtml(badgeCode)}</div>
                <h2>${escapeHtml(badgeTitle)}</h2>
                <div class="mono" style="font-size:9px;margin-top:6px;color:rgba(22,24,27,.6)">${member ? 'CLICK TO FLIP / PROFILE' : '拖动摆动 · 点击翻面'}</div>
              </div>
            </div>
            <div class="badge-face badge-back">
              <div class="tag-num" style="align-self:flex-start">${member ? member.unit : 'CLASS ARCHIVE'}</div>
              <h3 style="margin:12px 0 4px;font-size:22px">${escapeHtml(badgeTitle)}</h3>
              <p class="mono" style="margin:0;font-size:9px;color:var(--accent)">${CONFIG.unofficialNotice}</p>
              <div class="badge-stats">
                <div class="badge-stat"><strong>${roster.length}</strong><small>班级成员</small></div>
                <div class="badge-stat"><strong>${activities.length}</strong><small>活动记录</small></div>
              </div>
              <p style="font-size:12px;line-height:1.7;color:rgba(255,255,255,.78);margin:0">
                ${member
                  ? (memberStory?.profile?.signature ? escapeHtml(memberStory.profile.signature) : '点击下方「查看/编辑个人资料」可查阅或更新 10 项介绍字段。')
                  : '原站制作人：薛哲（X-zhe324）<br>前端 HUD 协作者：wonderhate<br>数据后端：Cloudflare Workers + D1 + R2'}
              </p>
              <div style="margin-top:auto;font-family:var(--font-mono);font-size:9px;opacity:.55">CS·2 // ${new Date().getFullYear()}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="profile-bottom">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-dark btn-sm" type="button" id="pThemeY">01 终末蓝</button>
          <button class="btn-outline btn-sm" type="button" id="pThemeD">02 深炭灰</button>
          <button class="btn-outline btn-sm" type="button" id="pFlipBtn">翻面</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${member ? `<button class="btn-dark btn-sm" type="button" id="pDetailBtn">查看 / 编辑 10 项资料</button>` : ''}
          ${member ? `<button class="btn-outline btn-sm" type="button" id="pBackClass">返回班级工牌</button>` : ''}
          <button class="btn-dark btn-sm" type="button" id="pGoNotes">同学手记 ↗</button>
        </div>
      </div>
    </section>
  `;

  const pView = container.querySelector('#pView');
  const card = container.querySelector('#pBadgeCard');
  const anchor = container.querySelector('#pAnchor');

  const setTheme = t => {
    theme = t;
    pView.classList.toggle('theme-dark', theme === 'dark');
    playTick(theme === 'dark' ? 680 : 940, 0.03);
  };
  container.querySelector('#pBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#pThemeY').addEventListener('click', () => setTheme('yellow'));
  container.querySelector('#pThemeD').addEventListener('click', () => setTheme('dark'));
  container.querySelector('#pFlipBtn').addEventListener('click', () => {
    flipped = !flipped; card.classList.toggle('flipped', flipped); playTick(780, 0.025);
  });
  container.querySelector('#pGoNotes').addEventListener('click', () => navigate('/notes'));
  container.querySelector('#pBackClass')?.addEventListener('click', () => navigate('/profile'));

  // Auto-sleeping spring pendulum drag physics with release velocity momentum
  let angle = 0, vel = 0, dragging = false, startX = 0, prevAngle = 0, moved = 0, raf = 0;
  const tickSpring = () => {
    if (store.settings.reducedMotion) { angle = 0; vel = 0; anchor.style.transform = 'none'; raf = 0; return; }
    if (!dragging) {
      vel += -angle * 0.12;
      vel *= 0.89;
      angle += vel;
    }
    anchor.style.transform = `rotate(${angle.toFixed(2)}deg)`;
    if (!dragging && Math.abs(angle) < 0.04 && Math.abs(vel) < 0.04) {
      angle = 0; vel = 0; anchor.style.transform = 'none'; raf = 0; return;
    }
    raf = requestAnimationFrame(tickSpring);
  };

  anchor.addEventListener('pointerdown', e => {
    if (store.settings.reducedMotion || window.innerWidth < 768) {
      moved = 0; dragging = false; return;
    }
    dragging = true; startX = e.clientX; prevAngle = angle; moved = 0;
    try { anchor.setPointerCapture?.(e.pointerId); } catch {}
    if (!raf) raf = requestAnimationFrame(tickSpring);
  });
  anchor.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    moved += Math.abs(dx);
    const nextAngle = Math.max(-22, Math.min(22, dx * 0.13));
    vel = (nextAngle - prevAngle) * 0.45;
    prevAngle = nextAngle;
    angle = nextAngle;
  });
  const endDrag = () => {
    if (moved < 6) {
      flipped = !flipped;
      card.classList.toggle('flipped', flipped);
      playTick(820, 0.025);
    }
    dragging = false;
  };
  anchor.addEventListener('pointerup', endDrag);
  anchor.addEventListener('pointercancel', endDrag);

  // Member 10-field profile CRUD dialog
  container.querySelector('#pDetailBtn')?.addEventListener('click', () => {
    if (!member) return;
    const prof = memberStory?.profile || {};
    const editable = canEditMember(member.apiName);
    const wrap = document.createElement('div');
    const renderFields = () => {
      wrap.innerHTML = `
        <dl class="member-profile-dl">
          ${CONFIG.profileFields.map(([k, label]) => `<dt>${label}</dt><dd>${escapeHtml(prof[k] || '—')}</dd>`).join('')}
        </dl>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;flex-wrap:wrap;align-items:center">
          ${editable
            ? `<button class="btn-danger btn-sm" type="button" id="mpDel">清空个人介绍</button>
               <button class="btn-accent btn-sm" type="button" id="mpEdit">编辑资料 »</button>`
            : `<span class="mono" style="font-size:9.5px;color:var(--ink-soft)">只读查看（需本人或管理员权限编辑）</span>`}
        </div>
      `;
      wrap.querySelector('#mpDel')?.addEventListener('click', async () => {
        const ok = await confirmDialog(`确定清空 ${member.displayName} 的个人介绍卡吗？图文故事与照片会保留。`, '清空个人介绍');
        if (!ok) return;
        try {
          await deleteClassmateProfile(member.apiName);
          Object.keys(prof).forEach(k => delete prof[k]);
          memberStory = { ...memberStory, profile: {} };
          toast('个人介绍卡已清空');
          renderFields();
        } catch (err) { toast(err.message || '删除失败'); }
      });
      wrap.querySelector('#mpEdit')?.addEventListener('click', () => {
        const form = document.createElement('form');
        form.innerHTML = `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">
            ${CONFIG.profileFields.map(([k, label, type]) => `
              <div class="hud-field" style="${type === 'textarea' ? 'grid-column:1 / -1' : ''}">
                <label>${label}</label>
                ${type === 'textarea'
                  ? `<textarea class="hud-textarea" name="${k}" rows="2" maxlength="600">${escapeHtml(prof[k] || '')}</textarea>`
                  : `<input class="hud-input" name="${k}" type="${type}" maxlength="600" value="${escapeHtml(prof[k] || '')}">`}
              </div>
            `).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px">
            <button class="btn-outline btn-sm" type="button" data-dialog-close>取消</button>
            <button class="btn-accent btn-sm" type="submit">保存资料 »</button>
          </div>
        `;
        const h = openDialog({ title: `编辑 ${member.displayName} 个人介绍`, badge: 'EDIT', content: form });
        form.addEventListener('submit', async e => {
          e.preventDefault();
          const next = Object.fromEntries(CONFIG.profileFields.map(([k]) => [k, String(form.elements[k]?.value || '').trim()]));
          try {
            const res = await saveClassmateProfile(member.apiName, next);
            Object.assign(prof, res.profile || next);
            memberStory = { ...memberStory, profile: { ...prof } };
            toast('个人介绍已保存');
            h.close();
            renderFields();
          } catch (err) { toast(err.message || '保存失败'); }
        });
      });
    };
    renderFields();
    openDialog({ title: `${member.displayName} · 个人介绍卡`, badge: member.num, content: wrap });
  });

  return () => cancelAnimationFrame(raf);
}

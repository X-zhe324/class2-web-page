/**
 * Lanyard Badge Profile — Two-link spring pendulum (θ1 strap + θ2 card lag, k=0.08, d=0.86),
 * V-shaped dual woven straps, holographic foil sheen responding to pointer angle,
 * and per-frame delta flip detection (Claude P1-24 fix!).
 */
import { CONFIG } from '../config.js';
import { fetchActivities, fetchRoster, fetchClassmateStory } from '../api.js';
import { store, playTick } from '../store.js';
import { openDialog, escapeHtml } from '../ui/dialog.js';

export async function renderProfileView(container, { param, navigate }) {
  const [activities, roster] = await Promise.all([fetchActivities(), fetchRoster(true)]);
  const member = param ? roster.find(m => m.apiName === param || m.unit === param) : null;
  const memberStory = member ? await fetchClassmateStory(member.apiName) : null;
  let theme = 'blue';
  let flipped = false;

  const badgeTitle = member ? member.displayName : CONFIG.brand;
  const badgeCode = member ? member.unit : 'USTC · CS 2026 · CLASS 2';

  container.innerHTML = `
    <section class="profile-view" id="pView" aria-label="班级与个人工牌档案">
      <svg class="profile-contour hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g fill="none" stroke="var(--contour-stroke)" stroke-width="0.9">
          <circle cx="720" cy="450" r="240" stroke-dasharray="3 6"/>
          <circle cx="720" cy="450" r="330"/>
          <path d="M-40 620 C 260 540, 480 680, 760 560 S 1180 420, 1500 540"/>
          <path d="M-40 680 C 280 600, 500 730, 780 610 S 1200 470, 1500 590"/>
        </g>
      </svg>
      <div class="profile-bg-word" aria-hidden="true">${CONFIG.brand}</div>

      <div class="profile-head">
        <button class="btn-outline btn-sm" type="button" id="pBackHome">← 返回总览</button>
        <span class="tag-num">${member ? member.num : '04'}</span>
        <strong style="font-size:17px;letter-spacing:.06em">${member ? escapeHtml(member.displayName) : '班级工牌'}</strong>
      </div>

      <div class="lanyard-anchor" id="pAnchor" aria-label="可拖动摆动与点击翻面的双织带工牌">
        <div class="lanyard-vstrap" aria-hidden="true">
          <span class="strap left"><i>CS·2 // USTC</i></span>
          <span class="strap right"><i>CS·2 // USTC</i></span>
        </div>
        <div class="lanyard-clip" aria-hidden="true"></div>
        <div class="badge-flip-scene" id="pCardPivot">
          <div class="badge-card" id="pBadgeCard">
            <div class="badge-face badge-front">
              <div class="badge-header-bar"><span>CS·2 ARCHIVE</span><span>${escapeHtml(member ? member.num : 'CLASS')}</span></div>
              <div class="badge-art-wrap">
                <img src="/assets/renders/badge-art.webp" srcset="/assets/renders/badge-art.webp 1x, /assets/renders/badge-art@2x.webp 2x" alt="工业等高线工牌">
                <div class="badge-holo-foil" id="pHoloFoil" aria-hidden="true"></div>
              </div>
              <div class="badge-front-body">
                <div class="mono" style="font-size:9px;opacity:.62">${escapeHtml(badgeCode)}</div>
                <h2>${escapeHtml(badgeTitle)}</h2>
              </div>
              <div class="badge-barcode-footer">
                <span>USTC · 2026</span>
                <div class="barcode" aria-hidden="true">${[2,1,3,1,2,1,1,3,2,1,2,3,1,2,1].map(w => `<i style="width:${w}px"></i>`).join('')}</div>
              </div>
            </div>
            <div class="badge-face badge-back">
              <div class="tag-num" style="align-self:flex-start">${member ? escapeHtml(member.unit) : 'CLASS ARCHIVE'}</div>
              <h3 style="margin:12px 0 4px;font-size:22px">${escapeHtml(badgeTitle)}</h3>
              <p class="mono" style="margin:0;font-size:9px;color:var(--accent-bright)">${CONFIG.unofficialNotice}</p>
              <div class="badge-stats">
                <div class="badge-stat"><strong>${roster.length}</strong><small>班级席位</small></div>
                <div class="badge-stat"><strong>${activities.length}</strong><small>活动档案</small></div>
              </div>
              <p style="font-size:12px;line-height:1.7;color:rgba(233,238,245,.78);margin:0">
                ${member
                  ? (memberStory?.profile?.signature ? escapeHtml(memberStory.profile.signature) : '隐私占位模式：未获班级授权前不展示真实个人资料。')
                  : '原站制作：薛哲（X-zhe324）<br>视觉与 3D：Blender 5.2 Cycles PBR<br>后端：Cloudflare Workers + D1 + R2'}
              </p>
              <div style="margin-top:auto;font-family:var(--font-mono);font-size:9px;opacity:.55">CS·2 // ${new Date().getFullYear()}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="profile-bottom">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-dark btn-sm" type="button" id="pThemeB">01 终末蓝</button>
          <button class="btn-outline btn-sm" type="button" id="pThemeD">02 深炭灰</button>
          <button class="btn-outline btn-sm" type="button" id="pFlipBtn">翻面</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${member ? `<button class="btn-dark btn-sm" type="button" id="pDetailBtn">查看占位详情</button>` : ''}
          ${member ? `<button class="btn-outline btn-sm" type="button" id="pBackClass">返回班级工牌</button>` : ''}
          <button class="btn-dark btn-sm" type="button" id="pGoNotes">同学手记 ↗</button>
        </div>
      </div>
    </section>
  `;

  const pView = container.querySelector('#pView');
  const card = container.querySelector('#pBadgeCard');
  const anchor = container.querySelector('#pAnchor');
  const pivot = container.querySelector('#pCardPivot');
  const foil = container.querySelector('#pHoloFoil');

  const setTheme = t => {
    theme = t;
    pView.classList.toggle('theme-dark', theme === 'dark');
    playTick(theme === 'dark' ? 680 : 940, 0.03);
  };
  container.querySelector('#pBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#pThemeB').addEventListener('click', () => setTheme('blue'));
  container.querySelector('#pThemeD').addEventListener('click', () => setTheme('dark'));
  container.querySelector('#pFlipBtn').addEventListener('click', () => {
    flipped = !flipped; card.classList.toggle('flipped', flipped); playTick(780, 0.025);
  });
  container.querySelector('#pGoNotes').addEventListener('click', () => navigate('/notes'));
  container.querySelector('#pBackClass')?.addEventListener('click', () => navigate('/profile'));

  // Two-link spring pendulum (θ1 strap angle, θ2 card inertia lag)
  let theta1 = 0, vel1 = 0, theta2 = 0, vel2 = 0;
  let dragging = false, lastX = 0, lastY = 0, moved = 0, raf = 0;

  const tickSpring = () => {
    raf = 0;
    if (store.settings.reducedMotion) {
      theta1 = vel1 = theta2 = vel2 = 0;
      anchor.style.transform = 'none';
      pivot.style.transform = 'none';
      return;
    }
    if (!dragging) {
      vel1 = (vel1 - theta1 * 0.08) * 0.86;
      theta1 += vel1;
    }
    vel2 = (vel2 + (theta1 - theta2) * 0.14) * 0.84;
    theta2 += vel2;
    anchor.style.transform = `rotate(${theta1.toFixed(2)}deg)`;
    pivot.style.transform = `rotate(${((theta2 - theta1) * 0.65).toFixed(2)}deg)`;
    if (dragging || Math.abs(theta1) > 0.04 || Math.abs(vel1) > 0.04 || Math.abs(theta2) > 0.04 || Math.abs(vel2) > 0.04) {
      raf = requestAnimationFrame(tickSpring);
    } else {
      theta1 = vel1 = theta2 = vel2 = 0;
      anchor.style.transform = 'none';
      pivot.style.transform = 'none';
    }
  };

  anchor.addEventListener('pointerdown', e => {
    moved = 0; lastX = e.clientX; lastY = e.clientY;
    if (store.settings.reducedMotion || window.innerWidth < 768) return;
    dragging = true;
    try { anchor.setPointerCapture?.(e.pointerId); } catch {}
    if (!raf) raf = requestAnimationFrame(tickSpring);
  });
  anchor.addEventListener('pointermove', e => {
    const r = pivot.getBoundingClientRect();
    if (foil && r.width > 0) {
      const fx = ((e.clientX - r.left) / r.width) * 100;
      const fy = ((e.clientY - r.top) / r.height) * 100;
      foil.style.backgroundPosition = `${fx.toFixed(1)}% ${fy.toFixed(1)}%`;
    }
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    // Per-frame delta fix (Claude P1-24!)
    moved += Math.hypot(dx, dy);
    const nextT = Math.max(-22, Math.min(22, theta1 + dx * 0.14));
    vel1 = (nextT - theta1) * 0.85;
    theta1 = nextT;
  });
  const endDrag = () => {
    const wasTap = moved < 8;
    dragging = false;
    if (wasTap) {
      flipped = !flipped;
      card.classList.toggle('flipped', flipped);
      playTick(820, 0.025);
    }
    if (!raf && !store.settings.reducedMotion) raf = requestAnimationFrame(tickSpring);
  };
  anchor.addEventListener('pointerup', endDrag);
  anchor.addEventListener('pointercancel', endDrag);

  container.querySelector('#pDetailBtn')?.addEventListener('click', () => {
    if (!member) return;
    const prof = memberStory?.profile || {};
    openDialog({
      title: `${member.displayName} · 个人介绍卡`,
      badge: member.num,
      content: `<dl class="member-profile-dl">${CONFIG.profileFields.map(([k, label]) => `<dt>${label}</dt><dd>${escapeHtml(prof[k] || '—')}</dd>`).join('')}</dl><p class="mono" style="margin:14px 0 0;font-size:10px;opacity:.65">强制隐私占位模式：未获班级授权前只读且禁止写入占位数据。</p>`,
    });
  });

  return () => cancelAnimationFrame(raf);
}

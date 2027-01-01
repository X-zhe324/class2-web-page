/**
 * Lanyard Badge Profile (工牌拉起翻面)
 * Adapted from YHMX · Field Terminal src/suspension.js & src/profile.js (MIT License, Copyright (c) 2026 YHMX).
 * Real 9-link dual soft strap Verlet simulation on canvas + 5 analytic Springs (lean/pitch/flip/drop/foil)
 * + holographic foil sheen + pull-up/pull-sideways/tap-to-flip. Auto-sleeps cleanly to 0 rAF!
 */
import { CONFIG } from '../config.js';
import { fetchActivities, fetchRoster, fetchClassmateStory } from '../api.js';
import { store, playTick } from '../store.js';
import { Spring, runner, limit } from '../kinetics.js';
import { openDialog, escapeHtml } from '../ui/dialog.js';

const { sin, cos, hypot } = Math;
const LINKS = 9;
const DT = 1 / 120;
const GRAVITY = 9.34;
const INV_INERTIA = 12 / (1 + 0.69 * 0.69);
const HOOK = 0.545;
const bead = (x, y, inv = 1) => ({ x, y, bx: x, by: y, inv });

function moveBead(p, drag) {
  const x = p.x, y = p.y;
  p.x += (x - p.bx) * drag;
  p.y += (y - p.by) * drag + GRAVITY * DT * DT;
  p.bx = x; p.by = y;
}
function projectLink(a, b, len) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = hypot(dx, dy) || 1e-7;
  const s = (d - len) / ((a.inv + b.inv) * d);
  a.x += a.inv * dx * s; a.y += a.inv * dy * s;
  b.x -= b.inv * dx * s; b.y -= b.inv * dy * s;
}
function attachCard(node, body, len) {
  const sn = sin(body.angle), cs = cos(body.angle);
  const x = body.x + sn * HOOK - node.x;
  const y = body.y - cs * HOOK - node.y;
  const d = hypot(x, y) || 1e-7;
  const nx = x / d, ny = y / d;
  const da = HOOK * (nx * cs + ny * sn);
  const shift = (d - len) / (node.inv + 1 + INV_INERTIA * da * da);
  node.x += node.inv * nx * shift; node.y += node.inv * ny * shift;
  body.x -= nx * shift; body.y -= ny * shift;
  body.angle -= INV_INERTIA * da * shift;
}

class SuspensionRig {
  constructor() {
    this.body = Object.assign(bead(0, 0), { angle: 0, ba: 0 });
    this.rail = new Spring(0, 3.1, 0.7, 0.00025);
    this.feed = new Spring(0, 3.45, 0.78, 0.00025);
    this.reset(0.95, 1.2);
  }
  reset(top, space) {
    this.time = 0; this.age = 0; this.grip = null;
    this.space = space;
    this.top = Math.max(0.76, top);
    this.span = Math.min(limit((this.top - HOOK) * 0.42, 0.16, 0.36), space * 0.55);
    this.length = hypot(this.span, this.top - HOOK);
    this.rail.snap(0); this.feed.snap(0);
    Object.assign(this.body, bead(0, 0), { angle: 0, ba: 0 });
    this.cords = [-1, 1].map(dir => Array.from({ length: LINKS }, (_, i) => {
      const r = i / LINKS;
      return bead(dir * this.span * (1 - r), -this.top + (this.top - HOOK) * r, i ? 12 : 0);
    }));
    this.awake = false;
  }
  grab(x, y) {
    const b = this.body, dx = x - b.x, dy = y - b.y;
    const u = dx * cos(b.angle) + dy * sin(b.angle);
    const v = dy * cos(b.angle) - dx * sin(b.angle);
    this.grip = { x, y, u, v };
    this.follow(x, y);
  }
  follow(x, y) {
    const g = this.grip; if (!g) return;
    this.awake = true; this.age = 0;
    g.x = limit(x - g.u, -this.space, this.space) + g.u;
    g.y = limit(y - g.v, -0.45, 0.32) + g.v;
    this.rail.target = (g.x - g.u) * 0.72;
    const pull = g.y - g.v;
    this.feed.target = Math.max(-0.42 * this.length, pull * (pull < 0 ? 0.76 : 0.85)) + 0.08 * Math.abs(g.x - g.u);
  }
  release() {
    this.grip = null;
    this.rail.target = 0;
    this.feed.target = 0;
  }
  step(dt) {
    if (!this.awake && !this.grip) return false;
    this.time += Math.min(dt, 0.05);
    while (this.time >= DT) {
      this.time -= DT;
      this.rail.step(DT);
      this.feed.step(DT);
      const b = this.body;
      const drag = this.grip ? 0.90 : 0.986;
      moveBead(b, drag);
      const va = (b.angle - b.ba) * (this.grip ? 0.88 : 0.975);
      b.ba = b.angle; b.angle += va;

      const segLen = (this.length + this.feed.value) / LINKS;
      this.cords.forEach((cord, ci) => {
        const dir = ci ? 1 : -1;
        cord[0].x = this.rail.value + dir * this.span;
        cord[0].y = -this.top;
        for (let i = 1; i < LINKS; i++) moveBead(cord[i], 0.96);
      });
      for (let it = 0; it < 5; it++) {
        this.cords.forEach(cord => {
          for (let i = 0; i < LINKS - 1; i++) projectLink(cord[i], cord[i + 1], segLen);
          attachCard(cord[LINKS - 1], b, segLen);
        });
        if (this.grip) {
          const g = this.grip;
          const sn = sin(b.angle), cs = cos(b.angle);
          const gx = b.x + g.u * cs - g.v * sn;
          const gy = b.y + g.u * sn + g.v * cs;
          b.x += (g.x - gx) * 0.55;
          b.y += (g.y - gy) * 0.55;
        }
      }
      this.age += DT;
    }
    const v = hypot(this.body.x - this.body.bx, this.body.y - this.body.by) + Math.abs(this.body.angle - this.body.ba);
    if (!this.grip && !this.rail.moving && !this.feed.moving && v < 0.00018 && Math.abs(this.body.angle) < 0.003 && this.age > 0.35) {
      this.body.angle = this.body.ba = 0;
      this.awake = false;
      return false;
    }
    return true;
  }
}

export async function renderProfileView(container, { param, navigate }) {
  const [activities, roster] = await Promise.all([fetchActivities(), fetchRoster(true)]);
  const member = param ? roster.find(m => m.apiName === param || m.unit === param) : null;
  const memberStory = member ? await fetchClassmateStory(member.apiName) : null;
  let theme = 'blue';
  let reverse = false;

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
      <div class="profile-bg-word" id="pBgWord" aria-hidden="true">${CONFIG.brand}</div>

      <canvas class="lanyard-canvas" id="pStrapCanvas" aria-hidden="true"></canvas>

      <div class="profile-head">
        <button class="btn-outline btn-sm" type="button" id="pBackHome">← 返回总览</button>
        <span class="tag-num">${member ? member.num : '04'}</span>
        <strong style="font-size:17px;letter-spacing:.06em">${member ? escapeHtml(member.displayName) : '班级工牌'}</strong>
      </div>

      <div class="pass-centre" id="pCentre">
        <div class="lanyard-anchor-v2" id="pCarrier" aria-label="可拉起、拖拽摆动与点击翻面的双织带工牌">
          <div class="lanyard-clip" aria-hidden="true"></div>
          <div class="badge-flip-scene" id="pPivot">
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
                    : '原站制作：薛哲（X-zhe324）<br>视觉：Nano Banana 3 高精五角度<br>悬吊物理：9 段双织带 Verlet（YHMX MIT）'}
                </p>
                <div style="margin-top:auto;font-family:var(--font-mono);font-size:9px;opacity:.55">CS·2 // ${new Date().getFullYear()}</div>
              </div>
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
  const carrier = container.querySelector('#pCarrier');
  const card = container.querySelector('#pBadgeCard');
  const pivot = container.querySelector('#pPivot');
  const foil = container.querySelector('#pHoloFoil');
  const bgWord = container.querySelector('#pBgWord');
  const strapCanvas = container.querySelector('#pStrapCanvas');
  const sctx = strapCanvas.getContext('2d');

  const rig = new SuspensionRig();
  const lean = new Spring(0, 3.42, 0.69);
  const pitch = new Spring(0, 3.31, 0.75);
  const flipSpring = new Spring(0, 2.28, 0.615);
  const drop = new Spring(-0.18, 1.72, 0.635);
  drop.target = 0;

  let unit = 380, ox = 0, oy = 0, dragging = false, lastPx = 0, lastPy = 0, moved = 0;

  const resize = () => {
    const W = pView.clientWidth || window.innerWidth;
    const H = pView.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    strapCanvas.width = W * dpr;
    strapCanvas.height = H * dpr;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    unit = Math.min(H * 0.56, 420);
    ox = W * 0.5;
    oy = H * 0.5 + 14;
    rig.reset(oy / unit, Math.max(0.8, (W * 0.44) / unit));
    drawAll();
  };

  const drawStraps = () => {
    const W = pView.clientWidth || window.innerWidth;
    const H = pView.clientHeight || window.innerHeight;
    sctx.clearRect(0, 0, W, H);
    const b = rig.body;
    const pinX = ox + (b.x + HOOK * sin(b.angle)) * unit;
    const pinY = oy + (b.y - HOOK * cos(b.angle) + drop.value) * unit;
    const strapW = window.innerWidth < 768 ? 17 : 22;

    rig.cords.forEach((cord, ci) => {
      const pts = cord.map(pt => [ox + pt.x * unit, oy + (pt.y + drop.value) * unit]);
      pts.push([pinX, pinY + 8]);

      sctx.lineCap = 'butt';
      sctx.lineJoin = 'round';
      // Shadow
      sctx.beginPath();
      pts.forEach(([x, y], i) => (i ? sctx.lineTo(x + 6, y + 8) : sctx.moveTo(x + 6, y + 8)));
      sctx.strokeStyle = 'rgba(12, 18, 26, 0.18)';
      sctx.lineWidth = strapW + 2;
      sctx.stroke();

      // Main charcoal textile strap
      sctx.beginPath();
      pts.forEach(([x, y], i) => (i ? sctx.lineTo(x, y) : sctx.moveTo(x, y)));
      sctx.strokeStyle = '#14181F';
      sctx.lineWidth = strapW;
      sctx.stroke();

      // USTC Blue side seam accent
      sctx.beginPath();
      pts.forEach(([x, y], i) => (i ? sctx.lineTo(x, y) : sctx.moveTo(x, y)));
      sctx.strokeStyle = ci === 0 ? '#1E6FEB' : '#2E9BFF';
      sctx.lineWidth = 2.2;
      sctx.setLineDash([12, 6]);
      sctx.stroke();
      sctx.setLineDash([]);
    });
  };

  const drawAll = () => {
    const b = rig.body;
    const tx = b.x * unit;
    const ty = (b.y + drop.value) * unit;
    const deg = flipSpring.value * 180 + lean.value * 8.6;
    carrier.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) rotate(${b.angle.toFixed(4)}rad)`;
    card.style.transform = `rotateX(${(-pitch.value * 6.1).toFixed(2)}deg) rotateY(${deg.toFixed(2)}deg)`;
    if (foil) {
      const gloss = 50 + 38 * lean.value + b.angle * 45 + 30 * sin(flipSpring.value * Math.PI);
      foil.style.backgroundPosition = `${gloss.toFixed(1)}% 48%`;
    }
    if (bgWord) bgWord.style.transform = `translate3d(${((b.x + lean.value * 0.36) * 26).toFixed(1)}px,0,0)`;
    drawStraps();
  };

  const tick = runner(dt => {
    if (store.settings.reducedMotion) return false;
    const activeRig = rig.step(dt);
    lean.step(dt);
    pitch.step(dt);
    flipSpring.step(dt);
    drop.step(dt);
    drawAll();
    return activeRig || lean.moving || pitch.moving || flipSpring.moving || drop.moving;
  });

  const setTheme = t => {
    theme = t;
    pView.classList.toggle('theme-dark', theme === 'dark');
    playTick(theme === 'dark' ? 680 : 940, 0.03);
  };
  const toggleFlip = () => {
    reverse = !reverse;
    flipSpring.target = reverse ? 1 : 0;
    if (store.settings.reducedMotion) {
      flipSpring.snap(); drawAll();
    } else {
      tick();
    }
    playTick(800, 0.025);
  };

  container.querySelector('#pBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#pThemeB').addEventListener('click', () => setTheme('blue'));
  container.querySelector('#pThemeD').addEventListener('click', () => setTheme('dark'));
  container.querySelector('#pFlipBtn').addEventListener('click', toggleFlip);
  container.querySelector('#pGoNotes').addEventListener('click', () => navigate('/notes'));
  container.querySelector('#pBackClass')?.addEventListener('click', () => navigate('/profile'));

  carrier.addEventListener('pointerdown', e => {
    moved = 0; lastPx = e.clientX; lastPy = e.clientY;
    if (store.settings.reducedMotion) return;
    dragging = true;
    try { carrier.setPointerCapture?.(e.pointerId); } catch {}
    rig.grab((e.clientX - ox) / unit, (e.clientY - oy) / unit);
    tick();
  });
  carrier.addEventListener('pointermove', e => {
    const r = pivot.getBoundingClientRect();
    if (r.width > 0) {
      lean.target = limit(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
      pitch.target = limit(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
    }
    if (!dragging) return;
    const dx = e.clientX - lastPx, dy = e.clientY - lastPy;
    lastPx = e.clientX; lastPy = e.clientY;
    moved += hypot(dx, dy);
    rig.follow((e.clientX - ox) / unit, (e.clientY - oy) / unit);
    tick();
  });
  const endDrag = () => {
    if (!dragging && moved === 0) return;
    const wasTap = moved < 8;
    dragging = false;
    rig.release();
    lean.target = 0; pitch.target = 0;
    if (wasTap) toggleFlip();
    else if (!store.settings.reducedMotion) tick();
  };
  carrier.addEventListener('pointerup', endDrag);
  carrier.addEventListener('pointercancel', endDrag);

  container.querySelector('#pDetailBtn')?.addEventListener('click', () => {
    if (!member) return;
    const prof = memberStory?.profile || {};
    openDialog({
      title: `${member.displayName} · 个人介绍卡`,
      badge: member.num,
      content: `<dl class="member-profile-dl">${CONFIG.profileFields.map(([k, label]) => `<dt>${label}</dt><dd>${escapeHtml(prof[k] || '—')}</dd>`).join('')}</dl><p class="mono" style="margin:14px 0 0;font-size:10px;opacity:.65">强制隐私占位模式：未获班级授权前只读且禁止写入占位数据。</p>`,
    });
  });

  window.addEventListener('resize', resize, { passive: true });
  resize();
  if (!store.settings.reducedMotion) tick();

  return () => {
    tick.stop();
    window.removeEventListener('resize', resize);
  };
}

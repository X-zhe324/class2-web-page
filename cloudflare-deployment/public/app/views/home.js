/**
 * Home Overview — Decluttered Editorial Hero (matching reference f_001 density & 4-layer depth sandwich)
 * + True Multi-Frame Cycles PBR Landmark Turntable (±30° yaw, 600ms critical-damping spring return, lazy pre-decode)
 * + Below-the-fold Second Screen (4 peer module links strictly complying with SITE_STRUCTURE.md — NO /sphere link!).
 */
import { CONFIG } from '../config.js';
import { store, subscribe, playTick } from '../store.js';
import { openAccountModal } from '../ui/account-modal.js';

export async function renderHomeView(container, { query, navigate }) {
  let sceneIdx = 0;
  let switchTimer = 0;

  // Multi-frame turntable state (-30° .. +30°)
  let yaw = 0;
  let vyaw = 0;
  let dragging = false;
  let gestureLocked = null; // null | 'turn' | 'scroll'
  let startPx = 0, startPy = 0, lastPx = 0;
  let rafTurn = 0;
  let lastTurnT = 0;

  // Cached decoded frames per campus id (mobile auto-strides by 2 to halve bandwidth)
  const isNarrow = window.innerWidth < 768;
  const frameCache = new Map();

  const frameUrl = (campus, frameIdx) => `${campus.turntableDir}/f_${String(frameIdx).padStart(2, '0')}.webp`;
  const centerFrameIdx = campus => Math.floor((campus.turntableFrames - 1) / 2);

  function ensureFramesDecoded(campus) {
    if (frameCache.has(campus.id)) return frameCache.get(campus.id);
    const total = campus.turntableFrames;
    const stride = isNarrow ? 2 : 1;
    const slot = new Array(total).fill(null);
    frameCache.set(campus.id, slot);

    const indices = [];
    const mid = centerFrameIdx(campus);
    indices.push(mid);
    for (let d = stride; d < total; d += stride) {
      if (mid - d >= 0) indices.push(mid - d);
      if (mid + d < total) indices.push(mid + d);
    }

    const loadQueue = () => {
      for (const idx of indices) {
        const img = new Image();
        img.decoding = 'async';
        img.src = frameUrl(campus, idx);
        const ready = () => { slot[idx] = img; };
        img.decode ? img.decode().then(ready).catch(() => {}) : (img.onload = ready);
      }
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(loadQueue, { timeout: 600 });
    else window.setTimeout(loadQueue, 80);
    return slot;
  }

  function nearestReadySrc(campus, yawDeg) {
    const total = campus.turntableFrames;
    const norm = Math.max(0, Math.min(1, (yawDeg + 30) / 60));
    const target = Math.round(norm * (total - 1));
    const slot = frameCache.get(campus.id);
    if (!slot) return campus.hero;
    if (slot[target]) return slot[target].src;
    for (let off = 1; off < total; off++) {
      if (target - off >= 0 && slot[target - off]) return slot[target - off].src;
      if (target + off < total && slot[target + off]) return slot[target + off].src;
    }
    return campus.hero;
  }

  container.innerHTML = `
    <div class="home-scroll-page dot-grid">
      <section class="home-view" aria-label="CS·2 宇宙总览">
        <svg class="contour-svg hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g fill="none" stroke="var(--contour-stroke)" stroke-width="1">
            <path d="M-80 680 C 180 620, 310 540, 480 610 S 820 790, 1140 650 S 1400 500, 1540 560"/>
            <path d="M-80 735 C 200 665, 330 595, 500 665 S 840 835, 1160 700 S 1420 555, 1540 615"/>
            <path d="M-80 790 C 220 710, 360 645, 520 715 S 860 875, 1180 745 S 1440 605, 1540 665"/>
            <path d="M620 -60 C 720 120, 900 180, 1080 120 S 1380 40, 1520 160"/>
            <path d="M560 -60 C 680 150, 880 230, 1080 170 S 1400 90, 1520 220"/>
          </g>
        </svg>
        <div class="cross" style="left:22px;top:78px"></div>
        <div class="cross" style="right:22px;top:78px"></div>

        <!-- Layer 1: Giant hatched backdrop index -->
        <div class="home-giant-num" id="homeGiantNum" aria-hidden="true">01</div>

        <!-- Layer 2: Fine halftone dot disc -->
        <svg class="home-sun-hud hud-layer" id="homeBackDisc" viewBox="0 0 600 600" aria-hidden="true">
          <defs>
            <pattern id="cs2Halftone" width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="5" cy="5" r="2.2" fill="#1E6FEB" opacity="0.62"/>
            </pattern>
          </defs>
          <circle cx="330" cy="250" r="158" fill="url(#cs2Halftone)"/>
          <circle cx="330" cy="250" r="186" fill="none" stroke="rgba(42,72,110,0.22)" stroke-width="0.9" stroke-dasharray="3 5"/>
          <circle cx="484" cy="182" r="4.5" fill="#F472B6"/>
        </svg>

        <!-- Layer 3: Real Cycles PBR Multi-Frame Landmark Turntable (±30°) -->
        <div class="home-scene-wrap" id="homeSceneWrap" aria-label="可左右拖拽旋转 ±30° 的中科大标志性建筑 3D 转台">
          <img class="home-scene-img" id="homeSceneImg"
            src="${CONFIG.campuses[0].hero}"
            srcset="${CONFIG.campuses[0].hero} 1x, ${CONFIG.campuses[0].hero2x} 2x"
            alt="01 老北门 · 樱花大道 Cycles PBR 场景"
            draggable="false">
        </div>

        <!-- Layer 4: Foreground 0.8px micro-tick orbital arc -->
        <svg class="home-fg-arc hud-layer" id="homeFgArc" viewBox="0 0 900 540" aria-hidden="true">
          <ellipse cx="480" cy="290" rx="390" ry="96" transform="rotate(-10 480 290)" fill="none" stroke="rgba(42,72,110,0.28)" stroke-width="0.8" stroke-dasharray="2 6"/>
          <ellipse cx="480" cy="290" rx="355" ry="78" transform="rotate(-10 480 290)" fill="none" stroke="#1E6FEB" stroke-width="1.4" stroke-dasharray="140 620"/>
          <g id="homeArcTicks" stroke="rgba(42,72,110,0.34)" stroke-width="0.8"></g>
        </svg>

        <div class="home-turntable-hint hud-layer" id="homeTurnHint">AZ +00° / ±30° · DRAG</div>

        <!-- Decluttered Left Editorial Stack (3 calm tiers matching reference f_001) -->
        <div class="home-left">
          <h1 class="home-wordmark">CS<span class="mid-dot">·</span>2</h1>
          <div class="home-sub-line">
            <span class="hazard" aria-hidden="true"></span>
            <span>${CONFIG.heroHeadline}</span>
          </div>
          <p class="home-desc-line">${CONFIG.brandSubtitle} · ${CONFIG.brandEn}</p>
          <div class="home-cta-row">
            <button class="btn-accent" type="button" id="homeMemoriesCta">走进班级回忆 [启程] »</button>
            <button class="btn-outline" type="button" id="homeTerminalCta">班级终端</button>
          </div>
          <div class="home-unofficial-line">${CONFIG.unofficialNotice}</div>
        </div>

        <!-- Bottom-left borderless elevation sparkline -> /section -->
        <button class="home-spark" type="button" id="homeSectionBtn" title="查看时间剖面">
          <svg viewBox="0 0 240 42" aria-hidden="true">
            <line x1="0" y1="34" x2="240" y2="34" stroke="var(--line)"/>
            <polyline fill="rgba(30,111,235,0.16)" stroke="#1E6FEB" stroke-width="1.4" points="0,34 22,30 48,22 76,27 108,11 144,21 182,8 212,17 240,13 240,34"/>
            <circle cx="108" cy="11" r="2.8" fill="#2E9BFF" stroke="var(--ink)" stroke-width="0.8"/>
          </svg>
          <div class="home-spark-meta"><span>A — 时间剖面</span><span id="homeCoord">${CONFIG.campuses[0].coord}</span><span>A'</span></div>
        </button>

        <!-- Minimal Bottom Milestone Switcher Bar (NO portal cards or marquee cluttering hero!) -->
        <div class="home-bottom">
          <button class="link-chip" type="button" id="homeRouteBtn">校园全线图 ↗</button>
          <div class="scene-switcher" role="tablist" aria-label="三处地标场景切换" id="homeSceneTabs"></div>
          <button class="link-chip" type="button" id="homeScrollMoreBtn">探索栏目 ↓</button>
        </div>
      </section>

      <!-- Second Fold: 4 Peer Module Branches + Join Banner (matching SITE_STRUCTURE.md) -->
      <section class="home-second-fold" id="homeSecondFold" aria-label="站点栏目总览">
        <div class="home-fold-head">
          <h2>二班共栖 · 栏目目录</h2>
          <p>四大并列功能分支与社区入口，严守站点导航父子层级。</p>
        </div>
        <div class="home-portal-grid">
          <button class="portal-card" type="button" data-go="/entry">
            <span class="portal-card-idx">BRANCH 01</span>
            <h3>班级回忆</h3>
            <p>59 位同学呼号启程页、3D 空间照片球、斜切活动档案、杂志手记与工牌。</p>
            <span class="portal-card-go">进入班级回忆 ↗</span>
          </button>
          <button class="portal-card" type="button" data-go="/community">
            <span class="portal-card-idx">BRANCH 02</span>
            <h3>社区交流</h3>
            <p>规划中的班级好友、私聊与话题群组空间，欢迎先申请社区账号。</p>
            <span class="portal-card-go">查看社区 ↗</span>
          </button>
          <button class="portal-card" type="button" data-go="/bulletin">
            <span class="portal-card-idx">BRANCH 03</span>
            <h3>公告栏</h3>
            <p>班级重要通知、活动预告与协作发布中心（模块预留）。</p>
            <span class="portal-card-go">查看公告栏 ↗</span>
          </button>
          <button class="portal-card" type="button" data-go="/games">
            <span class="portal-card-idx">BRANCH 04</span>
            <h3>小游戏</h3>
            <p>轻量休闲互动区与班级挑战排行榜（模块预留）。</p>
            <span class="portal-card-go">进入小游戏 ↗</span>
          </button>
        </div>
        <div class="home-join-strip">
          <div>
            <strong>加入 26 级计科二班共栖社区</strong>
            <span>当前为隐私占位演示态，59 人呼号受保护，管理审核由 Worker Cookie 会话保障。</span>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn-accent btn-sm" type="button" id="homeJoinCta">创建社区账号 »</button>
            <button class="btn-outline btn-sm" type="button" data-go="/admin">管理后台</button>
          </div>
        </div>
      </section>
    </div>
  `;

  // Draw crisp 0.8px micro-ticks along foreground orbital arc
  const ticksG = container.querySelector('#homeArcTicks');
  if (ticksG) {
    const out = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const major = i % 6 === 0;
      const r0 = major ? 344 : 349;
      const r1 = 355;
      out.push(`<line x1="${(480 + r0 * Math.cos(a)).toFixed(1)}" y1="${(290 + r0 * 0.22 * Math.sin(a)).toFixed(1)}" x2="${(480 + r1 * Math.cos(a)).toFixed(1)}" y2="${(290 + r1 * 0.22 * Math.sin(a)).toFixed(1)}"/>`);
    }
    ticksG.setAttribute('transform', 'rotate(-10 480 290)');
    ticksG.innerHTML = out.join('');
  }

  const tabsEl = container.querySelector('#homeSceneTabs');
  tabsEl.innerHTML = CONFIG.campuses.map((c, i) => `
    <button type="button" class="scene-tab ${i === 0 ? 'active' : ''}" data-i="${i}" role="tab">
      <span class="diamond"></span>
      <span><span class="num">${c.num}</span>${c.shortName}</span>
    </button>
  `).join('');

  const sceneImg = container.querySelector('#homeSceneImg');
  const sceneWrap = container.querySelector('#homeSceneWrap');
  const backDisc = container.querySelector('#homeBackDisc');
  const fgArc = container.querySelector('#homeFgArc');
  const giantNum = container.querySelector('#homeGiantNum');
  const turnHint = container.querySelector('#homeTurnHint');

  const applyTurnVisuals = () => {
    const c = CONFIG.campuses[sceneIdx];
    const ratio = yaw / 30; // -1 .. +1
    if (sceneImg) {
      if (Math.abs(yaw) > 0.4) {
        const nextSrc = nearestReadySrc(c, yaw);
        if (sceneImg.dataset.curSrc !== nextSrc) {
          sceneImg.removeAttribute('srcset');
          sceneImg.src = nextSrc;
          sceneImg.dataset.curSrc = nextSrc;
        }
      } else if (sceneImg.dataset.curSrc !== c.hero) {
        sceneImg.src = c.hero;
        sceneImg.srcset = `${c.hero} 1x, ${c.hero2x} 2x`;
        sceneImg.dataset.curSrc = c.hero;
      }
      // Subtle depth parallax (NO fake card squishing rotateY!)
      sceneImg.style.transform = `translate3d(${(ratio * -1.8).toFixed(2)}%, 0, 0)`;
    }
    if (backDisc) backDisc.style.transform = `translate3d(${(ratio * -22).toFixed(1)}px, 0, 0)`;
    if (giantNum) giantNum.style.transform = `translate3d(${(ratio * -36).toFixed(1)}px, 0, 0)`;
    if (fgArc) fgArc.style.transform = `translate3d(${(ratio * 26).toFixed(1)}px, 0, 0)`;
    if (turnHint) {
      const sign = yaw >= 0 ? '+' : '';
      turnHint.textContent = `AZ ${sign}${String(Math.round(yaw)).padStart(2, '0')}° / ±30° · DRAG`;
    }
  };

  // Critical-damping 600ms spring return back to 0° (auto-sleeps to 0 rAF!)
  const kickReturn = () => {
    if (rafTurn || store.settings.reducedMotion || document.hidden) return;
    lastTurnT = 0;
    rafTurn = requestAnimationFrame(stepReturn);
  };
  const stepReturn = now => {
    rafTurn = 0;
    if (dragging || document.hidden || store.settings.reducedMotion) return;
    const dt = lastTurnT ? Math.min(0.05, (now - lastTurnT) / 1000) : 0.016;
    lastTurnT = now;
    // Critically damped spring (~600ms settle): omega = 9.0
    const omega = 9.0;
    const acc = -omega * omega * yaw - 2 * omega * vyaw;
    vyaw += acc * dt;
    yaw += vyaw * dt;
    if (Math.abs(yaw) < 0.08 && Math.abs(vyaw) < 0.15) {
      yaw = 0; vyaw = 0;
      applyTurnVisuals();
      return;
    }
    applyTurnVisuals();
    rafTurn = requestAnimationFrame(stepReturn);
  };

  sceneWrap.addEventListener('pointerdown', e => {
    if (store.settings.reducedMotion) return;
    ensureFramesDecoded(CONFIG.campuses[sceneIdx]);
    dragging = true;
    gestureLocked = null;
    startPx = lastPx = e.clientX;
    startPy = e.clientY;
    vyaw = 0;
    cancelAnimationFrame(rafTurn); rafTurn = 0;
  });
  sceneWrap.addEventListener('pointermove', e => {
    if (!dragging) return;
    const adx = Math.abs(e.clientX - startPx);
    const ady = Math.abs(e.clientY - startPy);
    if (gestureLocked === null && (adx > 6 || ady > 6)) {
      // Only claim drag if horizontal angle < 35° (leaves vertical scroll completely free!)
      gestureLocked = (adx > ady * 1.42) ? 'turn' : 'scroll';
      if (gestureLocked === 'turn') {
        try { sceneWrap.setPointerCapture?.(e.pointerId); } catch {}
      } else {
        dragging = false;
        return;
      }
    }
    if (gestureLocked !== 'turn') return;
    const dx = e.clientX - lastPx;
    lastPx = e.clientX;
    yaw = Math.max(-30, Math.min(30, yaw + dx * 0.22));
    applyTurnVisuals();
  });
  const endTurn = () => {
    if (!dragging) return;
    dragging = false;
    gestureLocked = null;
    if (Math.abs(yaw) > 0.08) kickReturn();
  };
  sceneWrap.addEventListener('pointerup', endTurn);
  sceneWrap.addEventListener('pointercancel', endTurn);

  const setScene = idx => {
    idx = (idx + CONFIG.campuses.length) % CONFIG.campuses.length;
    sceneIdx = idx;
    const c = CONFIG.campuses[idx];
    clearTimeout(switchTimer);
    yaw = 0; vyaw = 0; cancelAnimationFrame(rafTurn); rafTurn = 0;
    ensureFramesDecoded(c);
    sceneImg.classList.add('switching');
    switchTimer = window.setTimeout(() => {
      if (!sceneImg.isConnected) return;
      sceneImg.src = c.hero;
      sceneImg.srcset = `${c.hero} 1x, ${c.hero2x} 2x`;
      sceneImg.dataset.curSrc = c.hero;
      sceneImg.alt = `${c.num} ${c.name} Cycles PBR 场景`;
      giantNum.textContent = c.num;
      container.querySelector('#homeCoord').textContent = c.coord;
      sceneImg.classList.remove('switching');
      applyTurnVisuals();
    }, store.settings.reducedMotion ? 0 : 150);
    tabsEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === idx));
    playTick(760 + idx * 90, 0.03);
  };

  tabsEl.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setScene(Number(b.dataset.i))));
  container.querySelector('#homeMemoriesCta').addEventListener('click', () => navigate('/entry'));
  container.querySelector('#homeTerminalCta').addEventListener('click', () => navigate('/terminal'));
  container.querySelector('#homeJoinCta').addEventListener('click', () => openAccountModal('register', navigate));
  container.querySelector('#homeRouteBtn').addEventListener('click', () => navigate('/route'));
  container.querySelector('#homeSectionBtn').addEventListener('click', () => navigate('/section'));
  container.querySelector('#homeScrollMoreBtn').addEventListener('click', () => {
    container.querySelector('#homeSecondFold')?.scrollIntoView({ behavior: store.settings.reducedMotion ? 'auto' : 'smooth' });
  });
  container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));

  // Pre-decode landmark 01 frames lazily in idle time
  ensureFramesDecoded(CONFIG.campuses[0]);

  // Query param modal trigger (?login=1 / ?register=1)
  const sp = new URLSearchParams(window.location.search);
  if (query?.get('register') || sp.get('register')) openAccountModal('register', navigate);
  else if (query?.get('login') || sp.get('login')) openAccountModal('login', navigate);

  const onKey = e => {
    if (e.target?.matches?.('input,textarea,select')) return;
    if (e.key === 'ArrowRight') setScene(sceneIdx + 1);
    else if (e.key === 'ArrowLeft') setScene(sceneIdx - 1);
  };
  const unsub = subscribe(ev => {
    if (ev === 'settings' && store.settings.reducedMotion) {
      cancelAnimationFrame(rafTurn); rafTurn = 0; yaw = 0; vyaw = 0; applyTurnVisuals();
    }
  });
  window.addEventListener('keydown', onKey);

  return () => {
    clearTimeout(switchTimer);
    cancelAnimationFrame(rafTurn);
    unsub();
    window.removeEventListener('keydown', onKey);
  };
}

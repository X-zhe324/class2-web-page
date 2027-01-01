/**
 * Home Overview — Clean Landmark 2.5D Depth Parallax Stage + Real Z-Occluded 3D Planetary Orbital Rings
 * - 3 clean UI-free Flow Nano Banana 3 renders with real Depth Anything V2 RG16 parallax (±8° drag)
 * - 3 tilted sci-fi 3D USTC Blue orbital rings (real hardware Z-buffer occlusion behind/in front of landmarks;
 *   ring angle/position stay FIXED when dragging the landmark and do NOT jump when switching landmarks)
 * - Left-edge seam fog (NOT thick bottom fog)
 * - 3D-locked living details (GPU CSS keyframes, paused on STILL / reduced-motion)
 * - Removed: Sakura Bloom Dial (Item 3) & Depth Map view/button (Item 4)
 * - F12 live tuning API: window.CS2_TUNE
 */
import { CONFIG } from '../config.js';
import { store, subscribe, playTick } from '../store.js';
import { limit } from '../kinetics.js';
import { createDepthStage } from '../ui/depth-stage.js';
import { openAccountModal } from '../ui/account-modal.js';

function buildLivingDOM(campus) {
  if (campus.aliveMode === 'sakura') {
    const petals = Array.from({ length: 24 }, (_, i) => {
      const zone = i % 2;
      const ox = ((i * 47) % 190) - 95;
      const oy = ((i * 29) % 110) - 25;
      const dur = 5.4 + (i % 6) * 0.85;
      const delay = -(i * 0.68);
      const drift = (i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 9);
      const sz = 5.6 + (i % 3) * 2.2;
      const isUkon = i >= 20;
      return `<i class="petal ${isUkon ? 'ukon' : 'kanzan'}" data-zone="${zone}" style="--ox:${ox}px;--oy:${oy}px;width:${sz}px;height:${(sz * 0.68).toFixed(1)}px;--dur:${dur.toFixed(1)}s;--delay:${delay.toFixed(2)}s;--drift:${drift}px"></i>`;
    }).join('');
    return `<div class="living-layer living-sakura" aria-hidden="true">${petals}<span class="arch-shimmer" id="homeArchShimmer"></span></div>`;
  }
  if (campus.aliveMode === 'birds') {
    const perches = campus.living?.perches || [];
    return `<div class="living-layer living-birds" aria-hidden="true">
      ${perches.map((p, i) => `
        <div class="perch-bird bird-slot-${i}" data-perch="${i}" style="--bdur:${p.dur};--bdelay:${p.delay}">
          <svg class="campus-bird" viewBox="0 0 36 20">
            <path class="wing-l" d="M18 11 Q11 1 2 7 Q10 10 18 12"/>
            <path class="wing-r" d="M18 11 Q25 1 34 7 Q26 10 18 12"/>
            <ellipse class="bird-body" cx="18" cy="11.5" rx="3.8" ry="2.2"/>
            <circle class="bird-head" cx="21.5" cy="9.6" r="1.8"/>
          </svg>
        </div>`).join('')}
    </div>`;
  }
  const swans = campus.living?.swans || [];
  const glints = campus.living?.glints || [];
  return `<div class="living-layer living-swans" aria-hidden="true">
    ${glints.map((_, i) => `<i class="lake-glint" data-glint="${i}" style="width:${14 + (i % 3) * 8}px;--delay:${-(i * 0.55).toFixed(2)}s;--dur:${(2.6 + (i % 4) * 0.55).toFixed(1)}s"></i>`).join('')}
    ${swans.map((s, i) => `
      <div class="swan-glider ${s.dir > 0 ? 'dir-r' : 'dir-l'}" data-swan="${i}" style="--sdur:${s.dur};--sdelay:${s.delay};--sscale:${s.scale}">
        <span class="swan-ripple r1"></span>
        <span class="swan-ripple r2"></span>
        <svg viewBox="0 0 34 20">
          <ellipse cx="15" cy="16.5" rx="8.5" ry="2.2" fill="rgba(12,24,28,0.22)"/>
          <path d="M7 13.5 C9 9.5, 16 9.5, 21 12.6 C22.5 9.2, 23 5.2, 20.2 4.4 C19.2 4, 19.6 3, 21.4 3.5 C24.6 4.4, 25 9.4, 23 13 C25 14.2, 24 16, 19.8 16 L8.5 16 C5.8 16, 5.5 14.4, 7 13.5 Z" fill="#171C22"/>
          <path d="M21 4 L23.5 4.9 L21 5.3 Z" fill="#D14B4B"/>
        </svg>
      </div>`).join('')}
  </div>`;
}

function buildAnchorsDOM(campus) {
  return (campus.anchors || []).map((a, i) => {
    const rightAlign = a.dx < 0;
    return `<div class="scene-anchor-3d ${a.accent === 'sakura' ? 'is-sakura' : ''} ${rightAlign ? 'is-left' : ''}" data-anchor="${i}" style="--adelay:${(i * 0.7).toFixed(1)}s">
      <span class="anchor-core-wrap">
        <span class="anchor-ring"></span>
        <span class="anchor-core"></span>
      </span>
      <span class="anchor-leader"></span>
      <span class="anchor-pill">
        <b>${a.label}</b>
        <small>${a.sub || ''}</small>
      </span>
    </div>`;
  }).join('');
}

export async function renderHomeView(container, { query, navigate }) {
  let sceneIdx = 0;
  let ambientOn = true;
  let active = true;

  const tune = {
    depthScale: 0.36,
    depthCurve: 1.05,
    maxYawDeg: 8,
    maxPitchDeg: 8,
    hoverStrength: 0.14,
    springHz: 1.75,
    springDamping: 0.78,
    fovDeg: 38,
    modelScale: CONFIG.campuses[0].framing.modelScale,
    modelOffsetX: CONFIG.campuses[0].framing.modelOffsetX,
    modelOffsetY: CONFIG.campuses[0].framing.modelOffsetY,
    fogLeftWidth: 46,
    fogLeftOpacity: 1.0,
    fogBottomOpacity: 0.0,
    rings: true,
    ringSpeed: 1.0,
    ringGlow: 1.0,
    ringScale: 0.94,
    ringOffsetX: 0.19,
    ringOffsetY: -0.03,
    livingDetails: true,
    anchors: true,
    edgeSoftness: 0.10,
    cliffSmooth: 0.28,
  };
  const baseTune = { ...tune };

  container.innerHTML = `
    <div class="home-scroll-page dot-grid">
      <section class="home-view" id="homeRoot" aria-label="CS·2 宇宙总览">
        <!-- Flowing topographic contours -->
        <svg class="contour-svg contour-flowing hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g fill="none" stroke="var(--contour-stroke)" stroke-width="1">
            <path class="cf-line" d="M-80 680 C 180 620, 310 540, 480 610 S 820 790, 1140 650 S 1400 500, 1540 560"/>
            <path class="cf-line cf-rev" d="M-80 735 C 200 665, 330 595, 500 665 S 840 835, 1160 700 S 1420 555, 1540 615"/>
            <path class="cf-line" d="M-80 790 C 220 710, 360 645, 520 715 S 860 875, 1180 745 S 1440 605, 1540 665"/>
            <path class="cf-line cf-rev" d="M620 -60 C 720 120, 900 180, 1080 120 S 1380 40, 1520 160"/>
            <path class="cf-line" d="M560 -60 C 680 150, 880 230, 1080 170 S 1400 90, 1520 220"/>
          </g>
        </svg>
        <div class="cross" style="left:22px;top:78px"></div>
        <div class="cross" style="right:22px;top:78px"></div>

        <!-- Giant hatched backdrop numeral -->
        <div class="home-giant-num" id="homeGiantNum" aria-hidden="true">01</div>

        <!-- Halftone survey disc -->
        <svg class="home-sun-hud hud-layer" id="homeBackDisc" viewBox="0 0 600 600" aria-hidden="true">
          <defs>
            <pattern id="cs2Halftone" width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="5" cy="5" r="2.2" fill="#1E6FEB" opacity="0.44"/>
            </pattern>
          </defs>
          <circle cx="330" cy="250" r="164" fill="url(#cs2Halftone)"/>
          <circle cx="330" cy="250" r="194" fill="none" stroke="rgba(42,72,110,0.20)" stroke-width="0.9" stroke-dasharray="3 5" class="orbit-spin-slow"/>
          <circle cx="484" cy="182" r="4.2" fill="#F472B6"/>
        </svg>

        <!-- Full-bleed WebGL 2.5D Depth Parallax Stage + Real Z-Occluded 3D Planetary Orbital Rings -->
        <div class="home-depth-wrap" id="homeSceneWrap" aria-label="可上下左右拖拽 ±8° 的深度视差地标舞台">
          <canvas id="homeDepthCanvas" class="home-depth-canvas"></canvas>
          <div id="homeLivingSlot">${buildLivingDOM(CONFIG.campuses[0])}</div>
          <div id="homeAnchorsSlot">${buildAnchorsDOM(CONFIG.campuses[0])}</div>
        </div>

        <!-- Left-Edge Seam Fog (NOT bottom fog) -->
        <div class="home-fog-left" id="homeFogLeft" aria-hidden="true"></div>
        <div class="home-fog-bottom" id="homeFogBottom" aria-hidden="true"></div>

        <!-- Compact Chamfered Right-Side Tool Panel (No depth view / no sakura dial) -->
        <aside class="home-tool-panel" id="homeToolPanel" aria-label="场景视角工具面板">
          <div class="htp-head">
            <span class="mono">DEPTH // 2.5D</span>
            <b id="homeAzReadout">+0° / +0°</b>
          </div>
          <div class="htp-row htp-scenes" id="homeToolScenes">
            ${CONFIG.campuses.map((c, i) => `<button type="button" data-i="${i}" class="${i === 0 ? 'active' : ''}">${c.num}</button>`).join('')}
          </div>
          <div class="htp-row htp-angles">
            <button type="button" data-ang="-8">-8°</button>
            <button type="button" data-ang="0">0°</button>
            <button type="button" data-ang="8">+8°</button>
          </div>
          <div class="htp-row htp-actions">
            <button type="button" id="homeAmbientBtn" class="active" title="切换星环与环境活细节">LIVE</button>
            <button type="button" id="homeToolNegBtn" title="展开空间底片">底片 ↗</button>
          </div>
        </aside>

        <!-- Left Editorial Stack -->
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
          <div class="home-drag-tip mono">拖拽右侧景观 ±8° 观察遮挡（星环固定环绕） · F12 输入 <code>CS2_TUNE</code> 调参</div>
          <div class="home-unofficial-line">${CONFIG.unofficialNotice}</div>
        </div>

        <!-- Bottom-left borderless elevation sparkline -> /section -->
        <button class="home-spark" type="button" id="homeSectionBtn" title="查看景观深度剖面制图">
          <svg viewBox="0 0 240 42" aria-hidden="true">
            <line x1="0" y1="34" x2="240" y2="34" stroke="var(--line)"/>
            <polyline fill="rgba(30,111,235,0.16)" stroke="#1E6FEB" stroke-width="1.4" points="0,34 22,30 48,22 76,27 108,11 144,21 182,8 212,17 240,13 240,34"/>
            <circle cx="108" cy="11" r="2.8" fill="#2E9BFF" stroke="var(--ink)" stroke-width="0.8"/>
          </svg>
          <div class="home-spark-meta"><span>A — 剖面制图</span><span id="homeCoord">${CONFIG.campuses[0].coord}</span><span>A'</span></div>
        </button>

        <!-- Minimal Bottom Milestone Switcher Bar -->
        <div class="home-bottom">
          <button class="link-chip" type="button" id="homeRouteBtn">校园全线图 ↗</button>
          <div class="scene-switcher" role="tablist" aria-label="三处地标场景切换" id="homeSceneTabs"></div>
          <button class="link-chip" type="button" id="homeScrollMoreBtn">探索栏目 ↓</button>
        </div>
      </section>

      <!-- Second Fold -->
      <section class="home-second-fold" id="homeSecondFold" aria-label="站点栏目总览">
        <div class="home-fold-head">
          <h2>二班共栖 · 栏目目录</h2>
          <p>四大并列功能分支与社区入口，严守站点导航父子层级。</p>
        </div>
        <div class="home-portal-grid">
          <button class="portal-card" type="button" data-go="/entry">
            <span class="portal-card-idx">BRANCH 01</span>
            <h3>班级回忆</h3>
            <p>59 位同学呼号启程页、学术蓝 3D 空间照片球、实物活动档案、动态海报印版与拉起工牌。</p>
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

  const homeRoot = container.querySelector('#homeRoot');
  const tabsEl = container.querySelector('#homeSceneTabs');
  tabsEl.innerHTML = CONFIG.campuses.map((c, i) => `
    <button type="button" class="scene-tab ${i === 0 ? 'active' : ''}" data-i="${i}" role="tab">
      <span class="diamond"></span>
      <span><span class="num">${c.num}</span>${c.shortName}</span>
    </button>
  `).join('');

  const canvas = container.querySelector('#homeDepthCanvas');
  const sceneWrap = container.querySelector('#homeSceneWrap');
  const backDisc = container.querySelector('#homeBackDisc');
  const giantNum = container.querySelector('#homeGiantNum');
  const fogLeft = container.querySelector('#homeFogLeft');
  const fogBottom = container.querySelector('#homeFogBottom');
  const azReadout = container.querySelector('#homeAzReadout');
  const livingSlot = container.querySelector('#homeLivingSlot');
  const anchorsSlot = container.querySelector('#homeAnchorsSlot');
  const ambientBtn = container.querySelector('#homeAmbientBtn');

  function applyOverlayVars() {
    if (fogLeft) {
      fogLeft.style.width = `${tune.fogLeftWidth}%`;
      fogLeft.style.opacity = String(tune.fogLeftOpacity);
    }
    if (fogBottom) fogBottom.style.opacity = String(tune.fogBottomOpacity);
    if (livingSlot) livingSlot.style.display = tune.livingDetails ? '' : 'none';
    if (anchorsSlot) anchorsSlot.style.display = tune.anchors ? '' : 'none';
  }
  applyOverlayVars();

  function position3DOverlays(projectUVD, camState) {
    const c = CONFIG.campuses[sceneIdx];
    const ratioY = camState.yaw / Math.max(1, tune.maxYawDeg);
    const ratioP = camState.pitch / Math.max(1, tune.maxPitchDeg);
    if (backDisc) backDisc.style.transform = `translate3d(${(ratioY * -18).toFixed(1)}px, ${(ratioP * 8).toFixed(1)}px, 0)`;
    if (giantNum) giantNum.style.transform = `translate3d(${(ratioY * -26).toFixed(1)}px, ${(ratioP * 10).toFixed(1)}px, 0)`;
    if (azReadout) {
      azReadout.textContent = `${camState.yaw >= 0 ? '+' : ''}${camState.yaw.toFixed(0)}° / ${camState.pitch >= 0 ? '+' : ''}${camState.pitch.toFixed(0)}°`;
    }
    container.querySelectorAll('[data-ang]').forEach(x => {
      const target = Number(x.dataset.ang);
      x.classList.toggle('active', Math.abs(camState.yaw - target) < 0.6 && Math.abs(camState.pitch) < 0.6);
    });
    if (!camState.ready) return;

    const minSafeX = camState.width > 767 ? Math.min(390, camState.width * 0.30) : -20;

    const anchorNodes = anchorsSlot.querySelectorAll('[data-anchor]');
    (c.anchors || []).forEach((a, i) => {
      const node = anchorNodes[i];
      if (!node) return;
      const p = projectUVD(a.u, a.v, a.d);
      node.style.left = `${p.x.toFixed(1)}px`;
      node.style.top = `${p.y.toFixed(1)}px`;
      node.style.opacity = p.x < minSafeX ? '0' : '1';
      const pill = node.querySelector('.anchor-pill');
      const leader = node.querySelector('.anchor-leader');
      if (pill && leader) {
        const dx = a.dx || 40, dy = a.dy || -24;
        pill.style.transform = `translate(${dx}px, ${dy}px) translate(${dx < 0 ? '-100%' : '0'}, -50%)`;
        leader.style.width = `${Math.hypot(dx, dy).toFixed(1)}px`;
        leader.style.transform = `rotate(${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)}deg)`;
      }
    });

    if (c.aliveMode === 'sakura') {
      const zones = c.living?.sakuraZones || [];
      if (zones.length) {
        const z0 = projectUVD(zones[0].u, zones[0].v, zones[0].d);
        const z1 = projectUVD(zones[1].u, zones[1].v, zones[1].d);
        livingSlot.querySelectorAll('.petal').forEach(el => {
          const z = el.dataset.zone === '1' ? z1 : z0;
          el.style.left = `${z.x.toFixed(1)}px`;
          el.style.top = `${z.y.toFixed(1)}px`;
        });
      }
      const sh = c.living?.shimmer;
      const shEl = livingSlot.querySelector('#homeArchShimmer');
      if (sh && shEl) {
        const sp = projectUVD(sh.u, sh.v, sh.d);
        shEl.style.left = `${sp.x.toFixed(1)}px`;
        shEl.style.top = `${sp.y.toFixed(1)}px`;
      }
    } else if (c.aliveMode === 'birds') {
      const perches = c.living?.perches || [];
      livingSlot.querySelectorAll('[data-perch]').forEach(el => {
        const pSpec = perches[Number(el.dataset.perch)];
        if (!pSpec) return;
        const pp = projectUVD(pSpec.u, pSpec.v, pSpec.d);
        el.style.left = `${pp.x.toFixed(1)}px`;
        el.style.top = `${pp.y.toFixed(1)}px`;
      });
    } else if (c.aliveMode === 'swans') {
      const swans = c.living?.swans || [];
      livingSlot.querySelectorAll('[data-swan]').forEach(el => {
        const sSpec = swans[Number(el.dataset.swan)];
        if (!sSpec) return;
        const sp = projectUVD(sSpec.u, sSpec.v, sSpec.d);
        el.style.left = `${sp.x.toFixed(1)}px`;
        el.style.top = `${sp.y.toFixed(1)}px`;
      });
      const glints = c.living?.glints || [];
      livingSlot.querySelectorAll('[data-glint]').forEach(el => {
        const gSpec = glints[Number(el.dataset.glint)];
        if (!gSpec) return;
        const gp = projectUVD(gSpec.u, gSpec.v, gSpec.d);
        el.style.left = `${gp.x.toFixed(1)}px`;
        el.style.top = `${gp.y.toFixed(1)}px`;
      });
    }
  }

  const stage = createDepthStage(canvas, {
    rings: true,
    params: tune,
    onCamera: position3DOverlays,
    onReady: id => { if (active) homeRoot.dataset.depthReady = id; },
  });

  // Pointer drag (±8° up/down/left/right) & damped spring return (rings stay FIXED)
  let dragging = false, gestureLocked = null, startX = 0, startY = 0, activePointerId = null;
  sceneWrap.addEventListener('pointerdown', e => {
    if (store.settings.reducedMotion || !stage.ok) return;
    dragging = true; gestureLocked = null; activePointerId = e.pointerId;
    startX = e.clientX; startY = e.clientY;
    sceneWrap.classList.add('is-dragging');
    stage.setDragging(true);
    try { sceneWrap.setPointerCapture?.(e.pointerId); } catch {}
  });
  sceneWrap.addEventListener('pointermove', e => {
    if (!stage.ok) return;
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    if (dragging && e.pointerId === activePointerId) {
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (e.pointerType === 'touch' && gestureLocked === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        gestureLocked = Math.abs(dx) >= Math.abs(dy) * 0.7 ? 'orbit' : 'scroll';
        if (gestureLocked === 'scroll') {
          dragging = false; sceneWrap.classList.remove('is-dragging'); stage.setDragging(false); return;
        }
      }
      const targetYaw = limit(-(dx / Math.min(w * 0.42, 340)) * tune.maxYawDeg, -tune.maxYawDeg, tune.maxYawDeg);
      const targetPitch = limit((dy / Math.min(h * 0.42, 260)) * tune.maxPitchDeg, -tune.maxPitchDeg, tune.maxPitchDeg);
      stage.setTarget(targetYaw, targetPitch, { instant: true });
      stage.setDragging(true);
    } else if (!dragging && !store.settings.reducedMotion && tune.hoverStrength > 0 && e.pointerType === 'mouse') {
      const nx = (e.clientX / w) * 2 - 1, ny = (e.clientY / h) * 2 - 1;
      stage.setTarget(
        limit(-nx * tune.maxYawDeg * tune.hoverStrength, -2.2, 2.2),
        limit(ny * tune.maxPitchDeg * tune.hoverStrength, -1.8, 1.8)
      );
    }
  });
  const endDrag = e => {
    if (!dragging || (e && e.pointerId !== activePointerId)) return;
    dragging = false; gestureLocked = null; activePointerId = null;
    sceneWrap.classList.remove('is-dragging');
    stage.release();
  };
  sceneWrap.addEventListener('pointerup', endDrag);
  sceneWrap.addEventListener('pointercancel', endDrag);
  sceneWrap.addEventListener('pointerleave', () => { if (!dragging && stage.ok) stage.release(); });

  const setScene = (idx, dirHint = -1) => {
    idx = (idx + CONFIG.campuses.length) % CONFIG.campuses.length;
    sceneIdx = idx;
    const c = CONFIG.campuses[idx];
    tune.modelScale = c.framing.modelScale;
    tune.modelOffsetX = c.framing.modelOffsetX;
    tune.modelOffsetY = c.framing.modelOffsetY;
    giantNum.textContent = c.num;
    container.querySelector('#homeCoord').textContent = c.coord;
    livingSlot.innerHTML = buildLivingDOM(c);
    anchorsSlot.innerHTML = buildAnchorsDOM(c);
    tabsEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === idx));
    container.querySelectorAll('#homeToolScenes button').forEach((b, i) => b.classList.toggle('active', i === idx));
    applyOverlayVars();
    stage.loadScene(c, { introDir: dirHint });
    playTick(760 + idx * 90, 0.03);
  };

  tabsEl.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const next = Number(b.dataset.i);
    setScene(next, next >= sceneIdx ? -1 : 1);
  }));
  container.querySelectorAll('#homeToolScenes button').forEach(b => b.addEventListener('click', () => {
    const next = Number(b.dataset.i);
    setScene(next, next >= sceneIdx ? -1 : 1);
  }));
  container.querySelectorAll('[data-ang]').forEach(b => b.addEventListener('click', () => {
    const ang = Number(b.dataset.ang);
    stage.setAngle(ang, 0);
    container.querySelectorAll('[data-ang]').forEach(x => x.classList.toggle('active', x === b));
    playTick(840, 0.02);
  }));
  ambientBtn.addEventListener('click', () => {
    ambientOn = !ambientOn;
    ambientBtn.classList.toggle('active', ambientOn);
    ambientBtn.textContent = ambientOn ? 'LIVE' : 'STILL';
    homeRoot.classList.toggle('is-still', !ambientOn);
    stage.setAmbient(ambientOn);
    playTick(ambientOn ? 920 : 620, 0.02);
  });
  container.querySelector('#homeToolNegBtn').addEventListener('click', () => {
    navigate(`/gallery?negatives=1&campus=${CONFIG.campuses[sceneIdx].id}`);
  });
  container.querySelector('#homeMemoriesCta').addEventListener('click', () => navigate('/entry'));
  container.querySelector('#homeTerminalCta').addEventListener('click', () => navigate('/terminal'));
  container.querySelector('#homeJoinCta').addEventListener('click', () => openAccountModal('register', navigate));
  container.querySelector('#homeRouteBtn').addEventListener('click', () => navigate('/route'));
  container.querySelector('#homeSectionBtn').addEventListener('click', () => navigate('/section'));
  container.querySelector('#homeScrollMoreBtn').addEventListener('click', () => {
    container.querySelector('#homeSecondFold')?.scrollIntoView({ behavior: store.settings.reducedMotion ? 'auto' : 'smooth' });
  });
  container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));

  window.CS2_TUNE = {
    get() { return { ...tune, sceneId: CONFIG.campuses[sceneIdx].id, stage: stage.getState() }; },
    set(partial = {}) {
      Object.keys(partial).forEach(k => { if (k in tune) tune[k] = partial[k]; });
      stage.setParams(tune);
      applyOverlayVars();
      return this.get();
    },
    setScene(idx) { setScene(Number(idx) || 0, -1); return this.get(); },
    setAngle(yawDeg, pitchDeg = 0) { stage.setAngle(yawDeg, pitchDeg); return this.get(); },
    release() { stage.release(); return this.get(); },
    replayIntro() { stage.replayIntro(-1); return this.get(); },
    reset() {
      const c = CONFIG.campuses[sceneIdx];
      Object.assign(tune, baseTune, c.framing);
      stage.setParams(tune); stage.release(); applyOverlayVars();
      return this.get();
    },
  };

  stage.loadScene(CONFIG.campuses[0], { introDir: -1 });

  const sp = new URLSearchParams(window.location.search);
  if (query?.get('register') || sp.get('register')) openAccountModal('register', navigate);
  else if (query?.get('login') || sp.get('login')) openAccountModal('login', navigate);

  const onResize = () => stage.resize();
  const onKey = e => {
    if (e.target?.matches?.('input,textarea,select')) return;
    if (e.key === 'ArrowRight') setScene(sceneIdx + 1, -1);
    else if (e.key === 'ArrowLeft') setScene(sceneIdx - 1, 1);
  };
  const unsub = subscribe(ev => {
    if (ev === 'settings') {
      if (store.settings.reducedMotion) stage.release();
      stage.setAmbient(ambientOn && !store.settings.reducedMotion);
    }
  });
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('keydown', onKey);

  return () => {
    active = false;
    stage.destroy();
    unsub();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKey);
    if (window.CS2_TUNE) delete window.CS2_TUNE;
  };
}

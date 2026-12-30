import { CONFIG } from '../config.js';
import { fetchRoster } from '../api.js';
import { store, subscribe, playTick } from '../store.js';
import { toast } from '../ui/dialog.js';
import { openAccountModal } from '../ui/account-modal.js';

export async function renderHomeView(container, { query, navigate }) {
  let sceneIdx = 0;
  let rafMarquee = 0;
  let marqueeX = 0;
  let lastT = 0;

  // Pseudo-3D turntable drag state for right hero render
  let yaw = 0, pitch = 0, vyaw = 0, vpitch = 0, dragging = false, lastPx = 0, lastPy = 0, rafTurn = 0;

  // Auto-sleeping neural canvas state
  let rafNeural = 0;

  container.innerHTML = `
    <section class="home-view dot-grid" aria-label="CS·2 宇宙总览">
      <canvas class="home-neural-canvas hud-layer" id="homeNeuralCanvas" aria-hidden="true"></canvas>
      <svg class="contour-svg hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g fill="none" stroke="var(--contour-stroke)" stroke-width="1.2">
          <path d="M-80 680 C 180 620, 310 540, 480 610 S 820 790, 1140 650 S 1400 500, 1540 560"/>
          <path d="M-80 730 C 200 660, 330 590, 500 660 S 840 830, 1160 695 S 1420 550, 1540 610"/>
          <path d="M-80 780 C 220 705, 360 640, 520 710 S 860 870, 1180 740 S 1440 600, 1540 660"/>
          <path d="M620 -60 C 720 120, 900 180, 1080 120 S 1380 40, 1520 160"/>
          <path d="M560 -60 C 680 150, 880 230, 1080 170 S 1400 90, 1520 220"/>
        </g>
      </svg>
      <div class="cross" style="left:16px;top:74px"></div>
      <div class="cross" style="right:16px;top:74px"></div>

      <div class="home-giant-num" id="homeGiantNum">01</div>

      <svg class="home-sun-hud hud-layer" viewBox="0 0 600 600" aria-hidden="true">
        <defs>
          <pattern id="cs2Halftone" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="3.2" fill="#1E6FEB"/>
          </pattern>
        </defs>
        <circle cx="340" cy="240" r="142" fill="url(#cs2Halftone)" opacity="0.88"/>
        <ellipse cx="320" cy="260" rx="250" ry="72" transform="rotate(-14 320 260)" fill="none" stroke="rgba(42,72,110,0.34)" stroke-width="1.2" stroke-dasharray="6 5"/>
        <ellipse cx="320" cy="260" rx="215" ry="52" transform="rotate(-14 320 260)" fill="none" stroke="#2E9BFF" stroke-width="2.4" stroke-dasharray="140 460"/>
        <circle cx="340" cy="240" r="176" fill="none" stroke="rgba(42,72,110,0.2)"/>
        <circle cx="486" cy="186" r="5" fill="#F472B6"/>
      </svg>

      <div class="home-turntable-hint hud-layer" id="homeTurnHint">AZ +00° · EL +00° · DRAG TO TILT</div>
      <div class="home-scene-wrap" id="homeSceneWrap" aria-label="可拖拽倾斜的校区建筑占位图">
        <img class="home-scene-img" id="homeSceneImg" src="${CONFIG.campuses[0].hero}" srcset="${CONFIG.campuses[0].hero} 1x, ${CONFIG.campuses[0].hero2x} 2x" alt="01 东区白模场景" draggable="false">
      </div>

      <div class="home-left">
        <h1 class="home-wordmark">CS<span class="mid-dot">·</span>2</h1>
        <h2 class="home-headline">${CONFIG.heroHeadline}<span class="home-tagline">/ ${CONFIG.heroTagline}</span></h2>
        <div class="home-sub">
          <span class="hazard" aria-hidden="true"></span>
          <span>${CONFIG.brandSubtitle}</span>
          <span class="en">${CONFIG.brandEn}</span>
        </div>
        <div class="home-disclaimer">
          <span class="unofficial-pill">${CONFIG.unofficialNotice}</span>
        </div>
        <div class="home-cta-row">
          <button class="btn-accent" type="button" id="homeMemoriesCta">走进班级回忆 [启程] »</button>
          <button class="btn-outline" type="button" id="homeTerminalCta">&gt;_ 班级终端 <span class="keycap">J</span></button>
          <button class="btn-outline" type="button" id="homeJoinCta">加入社区</button>
        </div>
      </div>

      <div class="home-portal-cards" aria-label="五大并列栏目入口">
        <button class="portal-mini-card" type="button" data-go="/entry">
          <div><strong>01 班级回忆</strong><small>MEMORIES / 启程</small></div><span class="pm-arrow">↗</span>
        </button>
        <button class="portal-mini-card" type="button" data-go="/community">
          <div><strong>02 社区交流</strong><small>COMMUNITY</small></div><span class="pm-arrow">↗</span>
        </button>
        <button class="portal-mini-card" type="button" data-go="/bulletin">
          <div><strong>03 公告栏</strong><small>BULLETIN</small></div><span class="pm-arrow">↗</span>
        </button>
        <button class="portal-mini-card" type="button" data-go="/games">
          <div><strong>04 小游戏</strong><small>GAMES</small></div><span class="pm-arrow">↗</span>
        </button>
      </div>

      <button class="home-spark hud-layer" style="pointer-events:auto" type="button" id="homeSectionBtn" title="查看时间剖面">
        <svg viewBox="0 0 280 50">
          <line x1="0" y1="40" x2="280" y2="40" stroke="rgba(42,72,110,0.28)"/>
          <polyline fill="rgba(30,111,235,0.22)" stroke="#1E6FEB" stroke-width="1.6" points="0,40 26,36 56,26 90,32 128,14 168,24 212,10 248,20 280,16 280,40"/>
          <circle cx="128" cy="14" r="3" fill="#2E9BFF" stroke="#14181F"/>
        </svg>
        <div class="home-spark-meta"><span>A — 时间剖面</span><span id="homeCoord">${CONFIG.campuses[0].coord}</span><span>A'</span></div>
      </button>

      <div class="roster-strip" aria-label="班级成员滚动带">
        <div class="roster-track" id="homeRosterTrack"></div>
      </div>

      <div class="home-bottom">
        <button class="link-chip" type="button" id="homeRouteBtn">◎ <span class="txt">校园全线图 ↗</span></button>
        <div class="scene-switcher" role="tablist" aria-label="校区场景切换" id="homeSceneTabs"></div>
        <button class="link-chip" type="button" id="homeSphereBtn">◌ <span class="txt">3D 照片球 ▾</span></button>
      </div>
    </section>
  `;

  const tabsEl = container.querySelector('#homeSceneTabs');
  tabsEl.innerHTML = CONFIG.campuses.map((c, i) => `
    <button type="button" class="scene-tab ${i === 0 ? 'active' : ''}" data-i="${i}" role="tab">
      <span class="diamond"></span>
      <span><span class="num">${c.num}</span>${c.name}</span>
    </button>
  `).join('');

  const sceneImg = container.querySelector('#homeSceneImg');
  const sceneWrap = container.querySelector('#homeSceneWrap');
  const turnHint = container.querySelector('#homeTurnHint');

  const applyTurnTransform = () => {
    if (!sceneImg) return;
    if (store.settings.reducedMotion) {
      sceneImg.style.transform = 'translate3d(4%,0,0)';
      return;
    }
    sceneImg.style.transform = `translate3d(${(4 + yaw * 0.65).toFixed(2)}%, ${(pitch * 0.45).toFixed(2)}%, 0) rotateY(${yaw.toFixed(2)}deg) rotateX(${(-pitch).toFixed(2)}deg)`;
    if (turnHint) {
      const sy = yaw >= 0 ? '+' : '';
      const sp = pitch >= 0 ? '+' : '';
      turnHint.textContent = `AZ ${sy}${String(Math.round(yaw)).padStart(2, '0')}° · EL ${sp}${String(Math.round(pitch)).padStart(2, '0')}° · DRAG TO TILT`;
    }
  };

  const kickTurn = () => {
    if (rafTurn || store.settings.reducedMotion || document.hidden) return;
    rafTurn = requestAnimationFrame(stepTurn);
  };
  const stepTurn = () => {
    rafTurn = 0;
    if (!dragging) {
      yaw += vyaw;
      pitch += vpitch;
      // Smooth spring return toward neutral viewing angle
      vyaw = (vyaw - yaw * 0.028) * 0.84;
      vpitch = (vpitch - pitch * 0.028) * 0.84;
    }
    yaw = Math.max(-18, Math.min(18, yaw));
    pitch = Math.max(-10, Math.min(10, pitch));
    applyTurnTransform();
    if (dragging || Math.abs(yaw) > 0.05 || Math.abs(pitch) > 0.05 || Math.abs(vyaw) > 0.02 || Math.abs(vpitch) > 0.02) {
      kickTurn();
    } else {
      yaw = 0; pitch = 0; vyaw = 0; vpitch = 0; applyTurnTransform();
    }
  };

  sceneWrap.addEventListener('pointerdown', e => {
    if (store.settings.reducedMotion) return;
    dragging = true; lastPx = e.clientX; lastPy = e.clientY; vyaw = 0; vpitch = 0;
    try { sceneWrap.setPointerCapture?.(e.pointerId); } catch {}
    kickTurn();
  });
  sceneWrap.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastPx, dy = e.clientY - lastPy;
    lastPx = e.clientX; lastPy = e.clientY;
    vyaw = dx * 0.08; vpitch = dy * 0.06;
    yaw = Math.max(-18, Math.min(18, yaw + vyaw));
    pitch = Math.max(-10, Math.min(10, pitch + vpitch));
    applyTurnTransform();
  });
  const endTurn = () => { dragging = false; kickTurn(); };
  sceneWrap.addEventListener('pointerup', endTurn);
  sceneWrap.addEventListener('pointercancel', endTurn);

  const setScene = idx => {
    idx = (idx + CONFIG.campuses.length) % CONFIG.campuses.length;
    sceneIdx = idx;
    const c = CONFIG.campuses[idx];
    if (!sceneImg) return;
    sceneImg.classList.add('switching');
    window.setTimeout(() => {
      sceneImg.src = c.hero;
      sceneImg.srcset = `${c.hero} 1x, ${c.hero2x} 2x`;
      sceneImg.alt = `${c.num} ${c.name} 白模场景`;
      container.querySelector('#homeGiantNum').textContent = c.num;
      container.querySelector('#homeCoord').textContent = c.coord;
      sceneImg.classList.remove('switching');
    }, store.settings.reducedMotion ? 0 : 170);
    tabsEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === idx));
    playTick(760 + idx * 90, 0.03);
  };

  tabsEl.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setScene(Number(b.dataset.i))));
  container.querySelector('#homeMemoriesCta').addEventListener('click', () => navigate('/entry'));
  container.querySelector('#homeTerminalCta').addEventListener('click', () => navigate('/terminal'));
  container.querySelector('#homeJoinCta').addEventListener('click', () => openAccountModal('register', navigate));
  container.querySelector('#homeRouteBtn').addEventListener('click', () => navigate('/route'));
  container.querySelector('#homeSectionBtn').addEventListener('click', () => navigate('/section'));
  container.querySelector('#homeSphereBtn').addEventListener('click', () => navigate('/sphere'));
  container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));

  // Auto-open account modal from query params (?login=1 / ?register=1)
  const sp = new URLSearchParams(window.location.search);
  if (query?.get('register') || sp.get('register')) openAccountModal('register', navigate);
  else if (query?.get('login') || sp.get('login')) openAccountModal('login', navigate);

  // 59-member HUD marquee strip (privacy placeholder by default)
  const track = container.querySelector('#homeRosterTrack');
  const buildTrack = async () => {
    const roster = await fetchRoster(true);
    const items = roster.map(m => `<button type="button" class="roster-chip ${m.highlight ? 'highlight' : ''}" data-member="${m.apiName}" title="${m.displayName}">${m.isPlaceholder ? m.unit : m.displayName}</button>`).join('');
    track.innerHTML = items + items;
    track.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => navigate(`/notes/${encodeURIComponent(btn.dataset.member)}`));
    });
  };
  await buildTrack();

  const tickMarquee = now => {
    if (!lastT) lastT = now;
    const dt = Math.min(48, now - lastT); lastT = now;
    const half = track.scrollWidth / 2;
    if (half > 0) {
      marqueeX = (marqueeX + dt * 0.042) % half;
      track.style.transform = `translate3d(${-marqueeX}px,0,0)`;
    }
    rafMarquee = requestAnimationFrame(tickMarquee);
  };

  // Lightweight neural canvas overlay (Endfield blue-grey nodes)
  const neuralCanvas = container.querySelector('#homeNeuralCanvas');
  const nCtx = neuralCanvas?.getContext('2d');
  let nW = 0, nH = 0, nPts = [];
  const resizeNeural = () => {
    if (!neuralCanvas || !nCtx) return;
    nW = window.innerWidth; nH = window.innerHeight;
    neuralCanvas.width = nW; neuralCanvas.height = nH;
    const count = nW < 768 ? 16 : 30;
    nPts = Array.from({ length: count }, () => ({
      x: Math.random() * nW,
      y: Math.random() * nH,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.22,
      r: 1.2 + Math.random() * 1.4,
    }));
    drawNeural();
  };
  const drawNeural = () => {
    if (!nCtx) return;
    nCtx.clearRect(0, 0, nW, nH);
    const linkDist = nW < 768 ? 96 : 128;
    for (let i = 0; i < nPts.length; i++) {
      const p = nPts[i];
      if (!store.settings.reducedMotion) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > nW) p.vx *= -1;
        if (p.y < 0 || p.y > nH) p.vy *= -1;
      }
      for (let j = i + 1; j < nPts.length; j++) {
        const q = nPts[j];
        const dx = p.x - q.x, dy = p.y - q.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < linkDist * linkDist) {
          const alpha = (1 - Math.sqrt(d2) / linkDist) * 0.16;
          nCtx.strokeStyle = `rgba(30, 111, 235, ${alpha.toFixed(3)})`;
          nCtx.lineWidth = 0.8;
          nCtx.beginPath(); nCtx.moveTo(p.x, p.y); nCtx.lineTo(q.x, q.y); nCtx.stroke();
        }
      }
      nCtx.fillStyle = 'rgba(46, 155, 255, 0.42)';
      nCtx.beginPath(); nCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2); nCtx.fill();
    }
  };
  const tickNeural = () => {
    if (store.settings.reducedMotion || document.hidden) { rafNeural = 0; return; }
    drawNeural();
    rafNeural = requestAnimationFrame(tickNeural);
  };
  resizeNeural();

  const syncMotion = () => {
    cancelAnimationFrame(rafMarquee); rafMarquee = 0; lastT = 0;
    cancelAnimationFrame(rafNeural); rafNeural = 0;
    if (store.settings.marquee && !store.settings.reducedMotion && !document.hidden) {
      rafMarquee = requestAnimationFrame(tickMarquee);
    } else {
      track.style.transform = 'translate3d(0,0,0)';
    }
    if (!store.settings.reducedMotion && !document.hidden) {
      rafNeural = requestAnimationFrame(tickNeural);
    } else {
      drawNeural();
    }
    applyTurnTransform();
  };
  syncMotion();

  const onKey = e => {
    if (e.target?.matches?.('input,textarea,select')) return;
    if (e.key === 'ArrowRight') setScene(sceneIdx + 1);
    else if (e.key === 'ArrowLeft') setScene(sceneIdx - 1);
  };
  const unsub = subscribe(ev => {
    if (ev === 'settings') syncMotion();
    if (ev === 'privacy') { buildTrack(); toast('首页滚动带已按隐私模式刷新'); }
  });
  document.addEventListener('visibilitychange', syncMotion);
  window.addEventListener('resize', resizeNeural, { passive: true });
  window.addEventListener('keydown', onKey);

  return () => {
    cancelAnimationFrame(rafMarquee);
    cancelAnimationFrame(rafTurn);
    cancelAnimationFrame(rafNeural);
    unsub();
    document.removeEventListener('visibilitychange', syncMotion);
    window.removeEventListener('resize', resizeNeural);
    window.removeEventListener('keydown', onKey);
  };
}

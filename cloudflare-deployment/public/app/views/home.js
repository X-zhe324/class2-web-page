import { CONFIG } from '../config.js';
import { fetchRoster } from '../api.js';
import { store, subscribe, playTick } from '../store.js';
import { toast } from '../ui/dialog.js';

export async function renderHomeView(container, { navigate }) {
  let sceneIdx = 0;
  let rafId = 0;
  let marqueeX = 0;
  let lastT = 0;

  container.innerHTML = `
    <section class="home-view dot-grid" aria-label="CS·2 首页">
      <svg class="contour-svg hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g fill="none" stroke="rgba(22,24,27,0.085)" stroke-width="1.2">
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
            <circle cx="6" cy="6" r="3.2" fill="#FFE500"/>
          </pattern>
        </defs>
        <circle cx="340" cy="240" r="142" fill="url(#cs2Halftone)" opacity="0.9"/>
        <ellipse cx="320" cy="260" rx="250" ry="72" transform="rotate(-14 320 260)" fill="none" stroke="rgba(22,24,27,0.32)" stroke-width="1.2" stroke-dasharray="6 5"/>
        <ellipse cx="320" cy="260" rx="215" ry="52" transform="rotate(-14 320 260)" fill="none" stroke="#FFE500" stroke-width="2.4" stroke-dasharray="140 460"/>
        <circle cx="340" cy="240" r="176" fill="none" stroke="rgba(22,24,27,0.18)"/>
      </svg>

      <div class="home-scene-wrap">
        <img class="home-scene-img" id="homeSceneImg" src="${CONFIG.campuses[0].hero}" srcset="${CONFIG.campuses[0].hero} 1x, ${CONFIG.campuses[0].hero2x} 2x" alt="01 东区白模场景">
      </div>

      <div class="home-left">
        <h1 class="home-wordmark">CS<span class="mid-dot">·</span>2</h1>
        <div class="home-sub">
          <span class="hazard" aria-hidden="true"></span>
          <span>${CONFIG.brandSubtitle}</span>
          <span class="en">${CONFIG.brandEn}</span>
        </div>
        <div class="home-disclaimer">
          <span class="unofficial-pill">${CONFIG.unofficialNotice}</span>
        </div>
        <div class="home-cta-row">
          <button class="btn-accent" type="button" id="homeTerminalCta">
            <span>&gt;_ 班级终端</span><span class="keycap">J</span><span aria-hidden="true">»</span>
          </button>
          <button class="btn-outline" type="button" id="homeArchiveCta">活动档案 ↗</button>
        </div>
      </div>

      <button class="home-spark hud-layer" style="pointer-events:auto" type="button" id="homeSectionBtn" title="查看时间剖面">
        <svg viewBox="0 0 280 50">
          <line x1="0" y1="40" x2="280" y2="40" stroke="rgba(22,24,27,0.22)"/>
          <polyline fill="rgba(255,229,0,0.28)" stroke="var(--ink)" stroke-width="1.6" points="0,40 26,36 56,26 90,32 128,14 168,24 212,10 248,20 280,16 280,40"/>
          <circle cx="128" cy="14" r="3" fill="var(--accent)" stroke="var(--ink)"/>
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

  const setScene = idx => {
    idx = (idx + CONFIG.campuses.length) % CONFIG.campuses.length;
    sceneIdx = idx;
    const c = CONFIG.campuses[idx];
    const img = container.querySelector('#homeSceneImg');
    if (!img) return;
    img.classList.add('switching');
    window.setTimeout(() => {
      img.src = c.hero;
      img.srcset = `${c.hero} 1x, ${c.hero2x} 2x`;
      img.alt = `${c.num} ${c.name} 白模场景`;
      container.querySelector('#homeGiantNum').textContent = c.num;
      container.querySelector('#homeCoord').textContent = c.coord;
      img.classList.remove('switching');
    }, store.settings.reducedMotion ? 0 : 170);
    tabsEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === idx));
    playTick(760 + idx * 90, 0.03);
  };

  tabsEl.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setScene(Number(b.dataset.i))));
  container.querySelector('#homeTerminalCta').addEventListener('click', () => navigate('/terminal'));
  container.querySelector('#homeArchiveCta').addEventListener('click', () => navigate('/archive'));
  container.querySelector('#homeRouteBtn').addEventListener('click', () => navigate('/route'));
  container.querySelector('#homeSectionBtn').addEventListener('click', () => navigate('/section'));
  container.querySelector('#homeSphereBtn').addEventListener('click', () => navigate('/sphere'));

  // 59-member HUD marquee strip (privacy placeholder by default)
  const track = container.querySelector('#homeRosterTrack');
  const buildTrack = async () => {
    const roster = await fetchRoster(true);
    const items = roster.map(m => `<button type="button" class="roster-chip ${m.highlight ? 'highlight' : ''}" data-member="${m.apiName}" title="${m.displayName}">${m.isPlaceholder ? m.unit : m.displayName}</button>`).join('');
    track.innerHTML = items + items;
    track.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.member;
        navigate(`/notes/${encodeURIComponent(key)}`);
      });
    });
  };
  await buildTrack();

  const tick = now => {
    if (!lastT) lastT = now;
    const dt = Math.min(48, now - lastT); lastT = now;
    const half = track.scrollWidth / 2;
    if (half > 0) {
      marqueeX = (marqueeX + dt * 0.042) % half;
      track.style.transform = `translate3d(${-marqueeX}px,0,0)`;
    }
    rafId = requestAnimationFrame(tick);
  };
  const syncMotion = () => {
    cancelAnimationFrame(rafId); rafId = 0; lastT = 0;
    if (store.settings.marquee && !store.settings.reducedMotion && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    } else {
      track.style.transform = 'translate3d(0,0,0)';
    }
  };
  syncMotion();

  const onKey = e => {
    if (e.target.matches('input,textarea,select')) return;
    if (e.key === 'ArrowRight') setScene(sceneIdx + 1);
    else if (e.key === 'ArrowLeft') setScene(sceneIdx - 1);
  };
  const unsub = subscribe(ev => {
    if (ev === 'settings') syncMotion();
    if (ev === 'privacy') { buildTrack(); toast('首页滚动带已按隐私模式刷新'); }
  });
  document.addEventListener('visibilitychange', syncMotion);
  window.addEventListener('keydown', onKey);

  return () => {
    cancelAnimationFrame(rafId);
    unsub();
    document.removeEventListener('visibilitychange', syncMotion);
    window.removeEventListener('keydown', onKey);
  };
}

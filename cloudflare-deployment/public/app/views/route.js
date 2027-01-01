/**
 * Route Map — 全线地形 (Item 6, faithful to reference video f_007.jpg in Endfield Blue)
 * - Sculpted 3D Blender clay-relief campus diorama with Yexi Lake cove & physical S-curve track
 * - Drafting surface (#EDF0F3) + faint crosshair grid + corner contour lines
 * - Upper-left bold 「全线地形」 + upper-right segmented switcher 「俯视 | 剖面制图」
 * - 3 chamfered split station badges with vertical leader lines & diamond reticles
 * - Bottom 3-zone HUD: 「进入站点 ↗」 (blue CTA) | 3-stop diamond stepper | 「↺ 回正 000°」
 * - Interactive drag-orbit powered by createDepthStage (rings: false)
 */
import { CONFIG, getActivityCampus } from '../config.js';
import { fetchActivities } from '../api.js';
import { createDepthStage } from '../ui/depth-stage.js';
import { limit } from '../kinetics.js';
import { playTick } from '../store.js';

const ROUTE_STATIONS = [
  { id: 'northgate', num: '01', label: '老北门', u: 0.156, v: 0.34, d: 0.48, stemDir: 'up', len: 52 },
  { id: 'ruziniu',   num: '02', label: '孺子牛', u: 0.500, v: 0.46, d: 0.58, stemDir: 'up', len: 68 },
  { id: 'yexihu',    num: '03', label: '也西湖', u: 0.840, v: 0.35, d: 0.46, stemDir: 'up', len: 52 },
];

export async function renderRouteView(container, { navigate }) {
  const activities = await fetchActivities();
  const counts = { northgate: 0, ruziniu: 0, yexihu: 0 };
  activities.forEach(a => { const c = getActivityCampus(a); counts[c] = (counts[c] || 0) + 1; });

  let activeIdx = 2; // match reference f_007 highlighting station 03 on arrival (interactive!)

  container.innerHTML = `
    <section class="route-f007" aria-label="全线地形图">
      <!-- Faint drafting grid + subtle corner contours -->
      <svg class="route-corner-contours hud-layer" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g fill="none" stroke="rgba(42,72,110,0.12)" stroke-width="1">
          <path d="M-40 160 C 90 120, 180 70, 260 20"/>
          <path d="M-40 210 C 120 160, 220 100, 320 30"/>
          <path d="M-40 760 C 110 720, 200 790, 290 880"/>
          <path d="M1180 20 C 1280 90, 1360 120, 1480 90"/>
          <path d="M1120 880 C 1260 760, 1360 720, 1480 740"/>
        </g>
      </svg>

      <!-- Upper-left bold title & upper-right segmented switcher -->
      <header class="rf-head">
        <h1 class="rf-title">全线地形</h1>
        <div class="rf-seg" role="tablist" aria-label="视图切换">
          <button type="button" class="active" aria-selected="true">俯视</button>
          <button type="button" id="rfToSection">剖面制图</button>
        </div>
      </header>

      <!-- Interactive 3D Clay Relief Stage -->
      <div class="rf-stage" id="rfStage">
        <canvas id="rfCanvas" class="rf-canvas"></canvas>
        <div class="rf-pins" id="rfPins">
          ${ROUTE_STATIONS.map((s, i) => `
            <button type="button" class="rf-pin stem-${s.stemDir} ${i === activeIdx ? 'active' : ''}" data-idx="${i}">
              <span class="rf-badge"><b>${s.num}</b><span>${s.label}</span><small>${counts[s.id] || 0}</small></span>
              <i class="rf-leader" style="height:${s.len}px" aria-hidden="true"></i>
              <i class="rf-diamond" aria-hidden="true"></i>
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Bottom 3-zone reference HUD -->
      <footer class="rf-bottom">
        <div class="rf-bar-rule" aria-hidden="true">
          <span class="rf-bar-thick"></span>
          <span class="rf-bar-hatch"></span>
        </div>
        <div class="rf-bottom-inner">
          <button type="button" class="rf-enter-btn" id="rfEnterBtn">进入站点 ↗</button>
          <div class="rf-stepper" role="tablist" aria-label="三处地标站点">
            ${ROUTE_STATIONS.map((s, i) => `
              <button type="button" class="rf-step ${i === activeIdx ? 'active' : ''}" data-idx="${i}">
                <i class="rf-step-dia" aria-hidden="true"></i>
                <span class="rf-step-lbl"><b>${s.num}</b> ${s.label}</span>
              </button>
            `).join('')}
          </div>
          <button type="button" class="rf-reset-btn" id="rfResetBtn">↺ 回正 <b id="rfAngle">000°</b></button>
        </div>
      </footer>
    </section>
  `;

  const stageEl = container.querySelector('#rfStage');
  const canvas = container.querySelector('#rfCanvas');
  const angleEl = container.querySelector('#rfAngle');
  const pinEls = [...container.querySelectorAll('.rf-pin')];
  const stepEls = [...container.querySelectorAll('.rf-step')];

  const syncActive = idx => {
    activeIdx = idx;
    pinEls.forEach((el, i) => el.classList.toggle('active', i === idx));
    stepEls.forEach((el, i) => el.classList.toggle('active', i === idx));
    playTick(760 + idx * 80, 0.02);
  };

  const depthStage = createDepthStage(canvas, {
    rings: false,
    params: {
      depthScale: 0.28,
      depthCurve: 1.0,
      maxYawDeg: 8,
      maxPitchDeg: 5,
      modelScale: 1.04,
      modelOffsetX: 0,
      modelOffsetY: -0.02,
      edgeSoftness: 0.08,
    },
    onCamera: (projectUVD, st) => {
      if (angleEl) {
        const a = Math.round(Math.abs(st.yaw));
        angleEl.textContent = `${String(a).padStart(3, '0')}°`;
      }
      if (!st.ready) return;
      ROUTE_STATIONS.forEach((s, i) => {
        const p = projectUVD(s.u, s.v, s.d);
        const el = pinEls[i];
        if (!el) return;
        el.style.left = `${p.x.toFixed(1)}px`;
        el.style.top = `${p.y.toFixed(1)}px`;
      });
    },
  });

  // Load 3D clay-relief route map with real RG16 depth parallax
  depthStage.loadScene({
    id: 'route-clay',
    depthColor: '/assets/renders/depth/route_color.webp',
    depthMap: '/assets/renders/depth/route_depth_rg16.png',
    pivotDepth: 0.4695,
    framing: { modelScale: 1.06, modelOffsetX: 0, modelOffsetY: -0.02 },
  });

  let drag = false, sx = 0, sy = 0;
  stageEl.addEventListener('pointerdown', e => {
    if (e.target.closest('.rf-pin')) return;
    drag = true; sx = e.clientX; sy = e.clientY;
    depthStage.setDragging(true);
    try { stageEl.setPointerCapture?.(e.pointerId); } catch {}
  });
  stageEl.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    depthStage.setTarget(limit(-dx * 0.04, -8, 8), limit(dy * 0.03, -5, 5), { instant: true });
    depthStage.setDragging(true);
  });
  const end = () => { drag = false; depthStage.setDragging(false); };
  stageEl.addEventListener('pointerup', end);
  stageEl.addEventListener('pointercancel', end);

  pinEls.forEach(el => el.addEventListener('click', () => syncActive(Number(el.dataset.idx))));
  stepEls.forEach(el => el.addEventListener('click', () => syncActive(Number(el.dataset.idx))));
  container.querySelector('#rfEnterBtn').addEventListener('click', () => {
    navigate(`/archive?campus=${ROUTE_STATIONS[activeIdx].id}`);
  });
  container.querySelector('#rfResetBtn').addEventListener('click', () => {
    depthStage.release();
    playTick(880, 0.02);
  });
  container.querySelector('#rfToSection').addEventListener('click', () => navigate('/section'));

  const onResize = () => depthStage.resize();
  window.addEventListener('resize', onResize, { passive: true });
  return () => {
    depthStage.destroy();
    window.removeEventListener('resize', onResize);
  };
}

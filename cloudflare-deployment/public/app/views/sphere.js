import { CONFIG } from '../config.js';
import { fetchActivities } from '../api.js';
import { store } from '../store.js';
import { escapeHtml } from '../ui/dialog.js';

export async function renderSphereView(container, { navigate }) {
  const activities = await fetchActivities();
  const fallback = '/scenes/campus.svg';
  let mode = 'sphere'; // 'sphere' | 'glass'
  let glassAngle = 'orbit';

  container.innerHTML = `
    <section class="sphere-view dot-grid-dark" aria-label="空间底片与 3D 照片球">
      <div class="sphere-head">
        <div class="section-badge"><span class="ico">◌</span>空间底片</div>
        <div style="display:flex;gap:6px">
          <button class="btn-accent btn-sm" type="button" id="spModeSphere">3D 照片球</button>
          <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="spModeGlass">玻璃分层视图</button>
        </div>
      </div>

      <div id="spSphereWrap" style="position:absolute;inset:0">
        <div class="sphere-hero-title">${CONFIG.brand} · SPHERE</div>
        <div class="sphere-stage" id="spStage"><div class="sphere-world" id="spWorld"></div></div>
        <div class="sphere-hover-label" id="spHover"></div>
      </div>

      <div id="spGlassWrap" style="position:absolute;inset:0" hidden>
        <div class="glass-layers-stage">
          <div class="glass-stack orbit" id="spGlassStack">
            <div class="glass-pane p1"><img src="${CONFIG.campuses[2].still}" alt="远景层"></div>
            <div class="glass-pane p2"><img src="${CONFIG.campuses[1].still}" alt="中景层" style="opacity:.6"></div>
            <div class="glass-pane p3">
              <div style="padding:18px;align-self:end;justify-self:start;background:rgba(22,24,27,.72);border:1px solid var(--accent)">
                <span class="tag-num">LAYER 03</span>
                <div class="mono" style="font-size:10px;margin-top:4px;color:var(--accent)">DEPTH COMPOSITE / ${CONFIG.brand}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="sphere-bottom">
        <div class="mono" style="font-size:10px;color:rgba(255,255,255,.65)" id="spStatus">DRAG TO ROTATE · AUTO-SLEEP RAF ACTIVE</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-outline btn-sm" type="button" id="spGlassToggle" hidden style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.3)">切换平视 / 环绕</button>
          <button class="btn-outline btn-sm" type="button" id="spBackGal" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.3)">返回影像记录</button>
        </div>
      </div>
    </section>
  `;

  const world = container.querySelector('#spWorld');
  const stage = container.querySelector('#spStage');
  const hoverLabel = container.querySelector('#spHover');

  // Fibonacci 3D Sphere Engine (auto-pauses rAF when idle or hidden!)
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const cards = [];
  let yaw = 0, pitch = -0.07, vx = 0, vy = 0, pointer = null, moved = 0, rafId = 0, lastT = 0;

  activities.forEach((item, index) => {
    const y = 1 - ((index + 0.5) / activities.length) * 2;
    const r = Math.sqrt(1 - y * y), theta = goldenAngle * index;
    const cos = Math.cos(theta), sin = Math.sin(theta);
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'sphere-card';
    const img = document.createElement('img');
    const src = item.cover && !String(item.cover).includes('undefined.svg') ? item.cover : fallback;
    img.src = src; img.alt = item.title; img.draggable = false;
    img.onerror = () => { img.src = fallback; };
    el.appendChild(img);
    el.addEventListener('pointerenter', () => { if (!pointer) { hoverLabel.textContent = item.title; hoverLabel.classList.add('show'); } });
    el.addEventListener('pointerleave', () => hoverLabel.classList.remove('show'));
    el.addEventListener('click', () => { if (moved <= 6) navigate(`/archive/${encodeURIComponent(item.id)}`); });
    world.appendChild(el);
    cards.push({ el, normal: [cos * r, -y, sin * r], right: [sin, 0, -cos], down: [y * cos, r, y * sin] });
  });

  const renderSphere = () => {
    const radius = Math.min(window.innerWidth * 0.34, window.innerHeight * 0.32);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const toView = ([x, y, z]) => {
      const ax = x * cy + z * sy, az = z * cy - x * sy;
      return [ax, y * cp - az * sp, y * sp + az * cp];
    };
    const ordered = cards.map(c => {
      const [nx, ny, nz] = toView(c.normal);
      const [rx, ry, rz] = toView(c.right);
      const [dx, dy, dz] = toView(c.down);
      const front = (nz + 1) / 2;
      c.el.style.transform = `matrix3d(${rx},${ry},${rz},0,${dx},${dy},${dz},0,${nx},${ny},${nz},0,${nx * radius},${ny * radius},${nz * radius},1)`;
      c.el.style.opacity = (0.35 + front * 0.65).toFixed(2);
      return { el: c.el, z: nz };
    });
    ordered.sort((a, b) => a.z - b.z).forEach((o, i) => { o.el.style.zIndex = String(i + 2); });
  };

  const kick = () => {
    if (rafId || document.hidden || mode !== 'sphere') return;
    lastT = 0;
    rafId = requestAnimationFrame(step);
  };
  const step = now => {
    rafId = 0;
    if (mode !== 'sphere' || document.hidden) return;
    const dt = lastT ? Math.min(2.5, (now - lastT) / 16.667) : 1; lastT = now;
    if (!pointer && !store.settings.reducedMotion) {
      yaw += vx * dt;
      pitch = Math.max(-1.02, Math.min(1.02, pitch - vy * dt));
      const damp = Math.pow(0.93, dt);
      vx *= damp; vy *= damp;
    }
    renderSphere();
    if (pointer || Math.hypot(vx, vy) > 0.0004) kick();
  };

  stage.addEventListener('pointerdown', e => {
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    moved = 0; vx = 0; vy = 0;
    stage.setPointerCapture?.(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    pointer.x = e.clientX; pointer.y = e.clientY;
    moved += Math.hypot(dx, dy);
    const scale = Math.max(180, Math.min(window.innerWidth, window.innerHeight) * 0.45);
    vx = dx / scale; vy = dy / scale;
    yaw += vx;
    pitch = Math.max(-1.02, Math.min(1.02, pitch - vy));
    renderSphere();
  });
  const endPtr = () => { pointer = null; if (!store.settings.reducedMotion) kick(); };
  stage.addEventListener('pointerup', endPtr);
  stage.addEventListener('pointercancel', endPtr);

  const onResize = () => renderSphere();
  window.addEventListener('resize', onResize, { passive: true });
  renderSphere();

  // Mode toggle
  const setMode = m => {
    mode = m;
    container.querySelector('#spSphereWrap').hidden = m !== 'sphere';
    container.querySelector('#spGlassWrap').hidden = m !== 'glass';
    container.querySelector('#spGlassToggle').hidden = m !== 'glass';
    container.querySelector('#spModeSphere').className = m === 'sphere' ? 'btn-accent btn-sm' : 'btn-outline btn-sm btn-ghost-dark';
    container.querySelector('#spModeGlass').className = m === 'glass' ? 'btn-accent btn-sm' : 'btn-outline btn-sm btn-ghost-dark';
    container.querySelector('#spStatus').textContent = m === 'sphere' ? 'DRAG TO ROTATE · AUTO-SLEEP RAF ACTIVE' : 'GLASS NEGATIVE STACK · DEPTH COMPOSITE';
  };
  container.querySelector('#spModeSphere').addEventListener('click', () => setMode('sphere'));
  container.querySelector('#spModeGlass').addEventListener('click', () => setMode('glass'));
  container.querySelector('#spGlassToggle').addEventListener('click', () => {
    glassAngle = glassAngle === 'orbit' ? 'flat' : 'orbit';
    container.querySelector('#spGlassStack').className = `glass-stack ${glassAngle}`;
  });
  container.querySelector('#spBackGal').addEventListener('click', () => navigate('/gallery'));

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
  };
}

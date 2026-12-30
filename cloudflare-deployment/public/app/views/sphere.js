import { CONFIG } from '../config.js';
import { fetchActivities, deleteActivity } from '../api.js';
import { store } from '../store.js';
import { openDialog, confirmDialog, toast, escapeHtml } from '../ui/dialog.js';
import { openActivityEditor } from '../ui/activity-editor.js';

const PITCH_LIMIT = (52 * Math.PI) / 180; // ±52° matching design outline

function getActivityPages(item) {
  if (Array.isArray(item?.pages) && item.pages.length) return item.pages;
  const photos = Array.isArray(item?.photos) && item.photos.length ? item.photos : [item?.cover || '/scenes/campus.svg'];
  return photos.map(img => ({
    image: String(img || '').includes('undefined.svg') ? '/scenes/campus.svg' : img,
    text: item?.description || '',
  }));
}

export async function renderSphereView(container, { navigate }) {
  let activities = await fetchActivities();
  const fallback = '/scenes/campus.svg';
  let mode = 'sphere'; // 'sphere' | 'glass'
  let glassAngle = 'orbit';
  let sphereTone = 'blue'; // 'blue' (Endfield default) | 'warm' (design outline option)

  container.innerHTML = `
    <section class="sphere-view dot-grid-dark" id="spRoot" aria-label="空间底片与 3D 照片球">
      <div class="sphere-head">
        <button class="btn-outline btn-sm btn-ghost-dark" type="button" data-go="/home">← 返回总览</button>
        <button class="btn-outline btn-sm btn-ghost-dark" type="button" data-go="/entry">← 返回班级回忆</button>
        <div class="section-badge"><span class="ico">◌</span>3D 照片球</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn-accent btn-sm" type="button" id="spModeSphere">照片球</button>
          <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="spModeGlass">玻璃分层</button>
          <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="spToneBtn">切为暖色回忆</button>
          <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="spMenuBtn">Menu</button>
          <button class="btn-accent btn-sm" type="button" id="spNewBtn">＋ 新增活动</button>
        </div>
      </div>

      <div id="spSphereWrap" style="position:absolute;inset:0">
        <div class="sphere-hero-title">让每一次相聚 更有力量</div>
        <div class="sphere-stage" id="spStage"><div class="sphere-world" id="spWorld"></div></div>
        <div class="sphere-hover-label" id="spHover"></div>
      </div>

      <div id="spGlassWrap" style="position:absolute;inset:0" hidden>
        <div class="glass-layers-stage">
          <div class="glass-stack orbit" id="spGlassStack">
            <div class="glass-pane p1"><img src="${CONFIG.campuses[2].still}" alt="远景层"></div>
            <div class="glass-pane p2"><img src="${CONFIG.campuses[1].still}" alt="中景层" style="opacity:.62"></div>
            <div class="glass-pane p3">
              <div style="padding:18px;align-self:end;justify-self:start;background:rgba(19,23,30,.78);border:1px solid var(--accent-bright)">
                <span class="tag-num">LAYER 03</span>
                <div class="mono" style="font-size:10px;margin-top:4px;color:var(--accent-bright)">DEPTH COMPOSITE / ${CONFIG.brand}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="sphere-bottom">
        <div class="mono" style="font-size:10px;color:rgba(218,232,248,.75)" id="spStatus">DRAG TO ROTATE (±52°) · AUTO-SLEEP RAF ACTIVE · ${activities.length} ACTIVITIES</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-outline btn-sm btn-ghost-dark" type="button" id="spGlassToggle" hidden>切换平视 / 环绕</button>
          <button class="btn-outline btn-sm btn-ghost-dark" type="button" data-go="/gallery">影像记录</button>
        </div>
      </div>
    </section>
  `;

  const spRoot = container.querySelector('#spRoot');
  const world = container.querySelector('#spWorld');
  const stage = container.querySelector('#spStage');
  const hoverLabel = container.querySelector('#spHover');

  // Story stack dialog when clicking a sphere photo card
  const openActivityStoryDialog = (item) => {
    const pages = getActivityPages(item);
    let pageIdx = 0;
    const wrap = document.createElement('div');
    const draw = () => {
      const p = pages[pageIdx];
      wrap.innerHTML = `
        <div class="story-stack-stage">
          ${pages.length > 1 ? '<div class="story-card-ghost g2"></div><div class="story-card-ghost g1"></div>' : ''}
          ${pages.length > 1 ? '<button class="story-arrow-btn prev" type="button" id="spStPrev" aria-label="上一页">‹</button>' : ''}
          <div class="story-card-active" id="spStCard">
            <img src="${escapeHtml(p?.image || fallback)}" alt="${escapeHtml(item.title)} 第 ${pageIdx + 1} 页">
          </div>
          ${pages.length > 1 ? '<button class="story-arrow-btn next" type="button" id="spStNext" aria-label="下一页">›</button>' : ''}
          ${pages.length > 1 ? `<div class="tag-num" style="position:absolute;right:12px;bottom:10px;z-index:7">${pageIdx + 1} / ${pages.length}</div>` : ''}
        </div>
        <div class="mono" style="font-size:10px;color:var(--accent);margin-bottom:6px">${escapeHtml(item.date || '—')}</div>
        <p style="margin:0 0 14px;font-size:13.5px;line-height:1.8;white-space:pre-wrap">${escapeHtml(p?.text || item.description || '')}</p>
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <button class="btn-outline btn-sm" type="button" id="spStArchive">斜切档案中查看 ↗</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn-accent btn-sm" type="button" id="spStEdit">编辑图文卡</button>
            <button class="btn-danger btn-sm" type="button" id="spStDel">删除活动</button>
          </div>
        </div>
      `;

      const flip = (next, dir) => {
        if (pages.length < 2) return;
        const card = wrap.querySelector('#spStCard');
        if (card && !store.settings.reducedMotion) {
          card.classList.add(dir > 0 ? 'fly-next' : 'fly-prev');
          setTimeout(() => { pageIdx = (next + pages.length) % pages.length; draw(); }, 180);
        } else {
          pageIdx = (next + pages.length) % pages.length; draw();
        }
      };

      wrap.querySelector('#spStPrev')?.addEventListener('click', () => flip(pageIdx - 1, -1));
      wrap.querySelector('#spStNext')?.addEventListener('click', () => flip(pageIdx + 1, 1));
      wrap.querySelector('#spStCard img')?.addEventListener('click', () => flip(pageIdx + 1, 1));
      wrap.querySelector('#spStArchive').addEventListener('click', () => { h.close(); navigate(`/archive/${encodeURIComponent(item.id)}`); });
      wrap.querySelector('#spStEdit').addEventListener('click', () => {
        h.close();
        openActivityEditor(item, async () => { activities = await fetchActivities(true); rebuildSphere(); });
      });
      wrap.querySelector('#spStDel').addEventListener('click', async () => {
        const ok = await confirmDialog(`确定删除活动「${item.title}」吗？`, '删除活动');
        if (!ok) return;
        try {
          await deleteActivity(item.id);
          activities = await fetchActivities(true);
          h.close();
          toast('活动已删除');
          rebuildSphere();
        } catch (err) { toast(err.message || '删除失败'); }
      });
    };

    const onDialogKey = e => {
      if (pages.length < 2) return;
      if (e.key === 'ArrowRight') { pageIdx = (pageIdx + 1) % pages.length; draw(); }
      if (e.key === 'ArrowLeft') { pageIdx = (pageIdx - 1 + pages.length) % pages.length; draw(); }
    };
    document.addEventListener('keydown', onDialogKey);
    draw();
    const h = openDialog({
      title: item.title,
      badge: 'STORY',
      content: wrap,
      onClose: () => document.removeEventListener('keydown', onDialogKey),
    });
  };

  // Fibonacci 3D Sphere Engine (auto-pauses rAF when idle or hidden!)
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let cards = [];
  let yaw = 0, pitch = -0.07, vx = 0, vy = 0, pointer = null, moved = 0, rafId = 0, lastT = 0;

  const rebuildSphere = () => {
    world.innerHTML = '';
    cards = [];
    activities.forEach((item, index) => {
      const y = 1 - ((index + 0.5) / Math.max(1, activities.length)) * 2;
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
      el.addEventListener('click', () => { if (moved <= 6) openActivityStoryDialog(item); });
      world.appendChild(el);
      cards.push({ el, normal: [cos * r, -y, sin * r], right: [sin, 0, -cos], down: [y * cos, r, y * sin] });
    });
    renderSphere();
  };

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
      c.el.style.opacity = (0.28 + front * 0.72).toFixed(2);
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
      pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - vy * dt));
      const damp = Math.pow(0.93, dt);
      vx *= damp; vy *= damp;
    }
    renderSphere();
    if (pointer || Math.hypot(vx, vy) > 0.0004) kick();
  };

  stage.addEventListener('pointerdown', e => {
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    moved = 0; vx = 0; vy = 0;
    try { stage.setPointerCapture?.(e.pointerId); } catch {}
  });
  stage.addEventListener('pointermove', e => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    pointer.x = e.clientX; pointer.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    const scale = Math.max(180, Math.min(window.innerWidth, window.innerHeight) * 0.45);
    vx = dx / scale; vy = dy / scale;
    yaw += vx;
    pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - vy));
    renderSphere();
  });
  const endPtr = () => { pointer = null; if (!store.settings.reducedMotion) kick(); };
  stage.addEventListener('pointerup', endPtr);
  stage.addEventListener('pointercancel', endPtr);

  const onResize = () => renderSphere();
  window.addEventListener('resize', onResize, { passive: true });
  rebuildSphere();

  const setMode = m => {
    mode = m;
    container.querySelector('#spSphereWrap').hidden = m !== 'sphere';
    container.querySelector('#spGlassWrap').hidden = m !== 'glass';
    container.querySelector('#spGlassToggle').hidden = m !== 'glass';
    container.querySelector('#spModeSphere').className = m === 'sphere' ? 'btn-accent btn-sm' : 'btn-outline btn-sm btn-ghost-dark';
    container.querySelector('#spModeGlass').className = m === 'glass' ? 'btn-accent btn-sm' : 'btn-outline btn-sm btn-ghost-dark';
    container.querySelector('#spStatus').textContent = m === 'sphere'
      ? `DRAG TO ROTATE (±52°) · AUTO-SLEEP RAF ACTIVE · ${activities.length} ACTIVITIES`
      : 'GLASS NEGATIVE STACK · DEPTH COMPOSITE';
  };
  container.querySelector('#spModeSphere').addEventListener('click', () => setMode('sphere'));
  container.querySelector('#spModeGlass').addEventListener('click', () => setMode('glass'));
  container.querySelector('#spGlassToggle').addEventListener('click', () => {
    glassAngle = glassAngle === 'orbit' ? 'flat' : 'orbit';
    container.querySelector('#spGlassStack').className = `glass-stack ${glassAngle}`;
  });
  container.querySelector('#spToneBtn').addEventListener('click', e => {
    sphereTone = sphereTone === 'blue' ? 'warm' : 'blue';
    spRoot.classList.toggle('theme-warm', sphereTone === 'warm');
    e.currentTarget.textContent = sphereTone === 'warm' ? '切为工业蓝黑' : '切为暖色回忆';
  });
  container.querySelector('#spMenuBtn').addEventListener('click', () => toast('拖动旋转照片球（±52°），点击照片查看叠放图文故事卡'));
  container.querySelector('#spNewBtn').addEventListener('click', () => {
    openActivityEditor(null, async () => { activities = await fetchActivities(true); rebuildSphere(); });
  });
  container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
  };
}

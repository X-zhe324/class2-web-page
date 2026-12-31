/**
 * 3D Photo Sphere — Zero-Rewrite Reuse of cloudflare-deployment/public/script.js engine.
 * Preserves verbatim: Fibonacci golden-angle placement, #world/#frontWorld (nz > 0.10) central title occlusion,
 * circularDrag() edge-arc ±15° roll, maxPitch = ±60°, weak perspective (0.97–1.03), --shade / --blur depth fog,
 * frame-time-normalized .94 inertia damping, and shufflePhoto() 3-layer stacked card fly-out/fly-in animation.
 *
 * Minimal surgical upgrades only:
 *   1. Auto-sleep rAF (0 ticks when idle/hidden/reduced-motion)
 *   2. Dual-track auth (Cookie + HUD Bearer modal via api.js, zero window.prompt)
 *   3. CSS-token dual skin (default Endfield Blue, one-click toggle to Warm Memory)
 */
import { resolveActivityCover } from '../config.js';
import { fetchActivities, deleteActivity } from '../api.js';
import { store } from '../store.js';
import { openDialog, confirmDialog, toast, escapeHtml } from '../ui/dialog.js';
import { openActivityEditor } from '../ui/activity-editor.js';

export async function renderSphereView(container, { navigate }) {
  let activities = await fetchActivities();
  let sphereTone = 'blue'; // 'blue' (default Endfield Blue) | 'warm' (original cream paper)

  const maxRoll = 15 * Math.PI / 180;
  const maxPitch = 60 * Math.PI / 180;
  let yaw = 0, pitch = -4 * Math.PI / 180;
  let roll = 0, velocityX = 0, velocityY = 0, previousFrameTime = 0;
  let pointer = null, moved = 0, suppressClick = false, rafId = 0;
  let cards = [];

  container.innerHTML = `
    <section class="sphere-view" id="spRoot" data-sphere-theme="blue" aria-label="3D 照片球">
      <div class="sphere-head">
        <div class="sphere-head-left">
          <button class="btn-outline btn-sm sphere-ctrl" type="button" data-go="/home">← 返回总览</button>
          <button class="btn-outline btn-sm sphere-ctrl" type="button" data-go="/entry">← 班级回忆</button>
        </div>
        <div class="sphere-head-right">
          <button class="btn-outline btn-sm sphere-ctrl" type="button" id="spToneBtn">暖色回忆</button>
          <button class="btn-outline btn-sm sphere-ctrl" type="button" id="spMenuBtn">提示</button>
          <button class="btn-accent btn-sm" type="button" id="spNewBtn">＋ 新增活动</button>
        </div>
      </div>

      <main class="sphere-main" id="spMain">
        <div class="sphere-stage" id="spStage">
          <div class="sphere-world" id="spWorld"></div>
        </div>
        <h1 class="sphere-hero-title" aria-hidden="true">让每一次相聚<br>更有力量</h1>
        <div class="sphere-front-stage" aria-hidden="false">
          <div class="sphere-world" id="spFrontWorld"></div>
        </div>
        <div class="sphere-vignette"></div>
      </main>

      <div class="sphere-hover-title" id="spHoverTitle"></div>

      <div class="sphere-bottom">
        <div class="sphere-intro">
          26级计科二班 · 空间照片球
          <span>${activities.length} 项活动 · 原生双层景深引擎</span>
        </div>
        <div class="sphere-drag-hint">
          <span>拖动旋转 ±60° · 边缘划弧 ±15° 滚转<small>CLICK TO OPEN STORY DECK</small></span>
          <button class="btn-outline btn-sm sphere-ctrl" type="button" data-go="/gallery" style="pointer-events:auto">影像记录</button>
        </div>
      </div>
    </section>
  `;

  const spRoot = container.querySelector('#spRoot');
  const main = container.querySelector('#spMain');
  const stage = container.querySelector('#spStage');
  const world = container.querySelector('#spWorld');
  const frontWorld = container.querySelector('#spFrontWorld');
  const titleLabel = container.querySelector('#spHoverTitle');

  const getFallback = () => sphereTone === 'warm' ? '/scenes/campus.svg' : '/assets/renders/cover-campus.webp';

  // Verbatim orbitView from public/script.js
  function orbitView(dx, dy) {
    yaw = (yaw + dx) % (2 * Math.PI);
    const nextPitch = pitch - dy;
    const limitedPitch = Math.max(-maxPitch, Math.min(maxPitch, nextPitch));
    const reachedPitchLimit = limitedPitch !== nextPitch;
    pitch = limitedPitch;
    return reachedPitchLimit;
  }

  // Verbatim circularDrag from public/script.js
  function circularDrag(ptr, x, y) {
    const ax = ptr.x - ptr.centerX, ay = ptr.y - ptr.centerY;
    const bx = x - ptr.centerX, by = y - ptr.centerY;
    const before = Math.hypot(ax, ay), after = Math.hypot(bx, by);
    const dx = bx - ax, dy = by - ay, distance = Math.hypot(dx, dy);
    if (!distance) return null;
    if (Math.min(before, after) < ptr.dragScale * 0.28 ||
        Math.abs(after - before) > Math.max(2, distance * 0.5)) {
      ptr.arc = null;
      return null;
    }
    const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    const arc = ptr.arc ??= { dx, dy, turn: 0, active: false };
    arc.turn += turn;
    const headingChange = Math.atan2(arc.dx * dy - arc.dy * dx, arc.dx * dx + arc.dy * dy);
    if (Math.abs(arc.turn) > 0.1 && headingChange * Math.sign(arc.turn) > 0.09) arc.active = true;
    return arc.active ? turn : null;
  }

  function openDetails(item) {
    const photos = (Array.isArray(item.pages) && item.pages.length
      ? item.pages.map(p => ({ image: p.image, text: p.text }))
      : (Array.isArray(item.photos) && item.photos.length ? item.photos : [item.cover || getFallback()]).map(img => ({ image: img, text: item.description || '' }))
    ).map(p => {
      const raw = String(p.image || '');
      if (raw.startsWith('/scenes/')) {
        return { ...p, image: sphereTone === 'warm' ? raw : resolveActivityCover({ cover: raw }, { warm: false }) };
      }
      return p;
    });
    let photoIndex = 0;
    let changingPhoto = false;

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="sphere-deck-wrap">
        <div class="sphere-detail-card" id="spDeckCard">
          <div class="sphere-detail-img-wrap" id="spDeckImgWrap">
            <img id="spDeckImg" src="${escapeHtml(photos[0]?.image || getFallback())}" alt="${escapeHtml(item.title)}">
            ${photos.length > 1 ? `<button class="story-arrow-btn prev" type="button" id="spPrevBtn" aria-label="上一页">‹</button><button class="story-arrow-btn next" type="button" id="spNextBtn" aria-label="下一页">›</button>` : ''}
            <span class="tag-num" id="spPhotoCount" style="position:absolute;bottom:10px;right:12px;z-index:5">${photoIndex + 1} / ${photos.length}</span>
          </div>
          <div class="sphere-detail-copy">
            <div class="mono" style="font-size:10px;color:var(--accent)">${escapeHtml(item.date || '—')}</div>
            <h2 style="margin:8px 0 10px;font-size:22px">${escapeHtml(item.title)}</h2>
            <p id="spDeckDesc" style="margin:0 0 18px;font-size:13.5px;line-height:1.8;white-space:pre-wrap">${escapeHtml(photos[0]?.text || item.description || '')}</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn-outline btn-sm" type="button" id="spOpenArch">档案中查看</button>
              <button class="btn-accent btn-sm" type="button" id="spEditBtn">编辑</button>
              <button class="btn-danger btn-sm" type="button" id="spDelBtn">删除</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const card = wrap.querySelector('#spDeckCard');
    const imgEl = wrap.querySelector('#spDeckImg');
    const descEl = wrap.querySelector('#spDeckDesc');
    const countEl = wrap.querySelector('#spPhotoCount');

    const showPhoto = () => {
      photoIndex = (photoIndex + photos.length) % photos.length;
      imgEl.src = photos[photoIndex]?.image || getFallback();
      imgEl.onerror = () => { imgEl.src = getFallback(); };
      descEl.textContent = photos[photoIndex]?.text || item.description || '';
      countEl.textContent = `${photoIndex + 1} / ${photos.length}`;
    };

    // Verbatim shufflePhoto() 3-layer card fly-out / fly-in timing from public/script.js
    const shufflePhoto = direction => {
      if (photos.length < 2 || changingPhoto) return;
      if (store.settings.reducedMotion) {
        photoIndex = (photoIndex + direction + photos.length) % photos.length;
        showPhoto();
        return;
      }
      changingPhoto = true;
      card.classList.remove('shuffle-in', 'shuffle-out', 'shuffle-in-back', 'shuffle-out-back');
      void card.offsetWidth;
      card.classList.add(direction > 0 ? 'shuffle-out' : 'shuffle-out-back');
      window.setTimeout(() => {
        photoIndex = (photoIndex + direction + photos.length) % photos.length;
        showPhoto();
        card.classList.remove('shuffle-out', 'shuffle-out-back');
        card.classList.add(direction > 0 ? 'shuffle-in' : 'shuffle-in-back');
        window.setTimeout(() => {
          card.classList.remove('shuffle-in', 'shuffle-in-back');
          changingPhoto = false;
        }, 460);
      }, 300);
    };

    wrap.querySelector('#spPrevBtn')?.addEventListener('click', () => shufflePhoto(-1));
    wrap.querySelector('#spNextBtn')?.addEventListener('click', () => shufflePhoto(1));
    imgEl.addEventListener('click', () => shufflePhoto(1));
    wrap.querySelector('#spOpenArch').addEventListener('click', () => { h.close(); navigate(`/archive/${encodeURIComponent(item.id)}`); });
    wrap.querySelector('#spEditBtn').addEventListener('click', () => {
      h.close();
      openActivityEditor(item, async () => { activities = await fetchActivities(true); renderSphere(); });
    });
    wrap.querySelector('#spDelBtn').addEventListener('click', async () => {
      const ok = await confirmDialog(`确定删除「${item.title}」吗？`, '删除活动');
      if (!ok) return;
      try {
        await deleteActivity(item.id);
        activities = await fetchActivities(true);
        h.close();
        toast('活动已删除');
        renderSphere();
      } catch (err) { toast(err.message || '删除失败'); }
    });

    const onKey = e => {
      if (e.key === 'ArrowRight') shufflePhoto(1);
      if (e.key === 'ArrowLeft') shufflePhoto(-1);
    };
    document.addEventListener('keydown', onKey);
    const h = openDialog({
      title: item.title,
      badge: 'DECK',
      size: 'wide',
      content: wrap,
      onClose: () => document.removeEventListener('keydown', onKey),
    });
    h.bodyEl.style.padding = '12px';
  }

  // Verbatim renderSphere from public/script.js
  function renderSphere() {
    world.replaceChildren();
    frontWorld.replaceChildren();
    cards = [];
    const count = activities.length;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const warm = sphereTone === 'warm';

    activities.forEach((item, index) => {
      const y = 1 - ((index + 0.5) / Math.max(1, count)) * 2;
      const radius = Math.sqrt(1 - y * y), theta = goldenAngle * index;
      const cos = Math.cos(theta), sin = Math.sin(theta);
      const normal = [cos * radius, -y, sin * radius];
      const right = [sin, 0, -cos];
      const down = [y * cos, radius, y * sin];
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'sphere-card'; card.dataset.index = String(index); card.draggable = false;
      card.setAttribute('aria-label', `查看活动：${item.title}`);
      const img = document.createElement('img');
      img.alt = item.title; img.draggable = false; img.decoding = 'async';
      img.src = resolveActivityCover(item, { warm });
      img.onerror = () => { img.src = getFallback(); };
      card.append(img);
      card.addEventListener('pointerenter', () => {
        if (!pointer) { titleLabel.textContent = item.title; titleLabel.classList.add('show'); }
      });
      card.addEventListener('pointerleave', () => titleLabel.classList.remove('show'));
      card.addEventListener('click', event => {
        if (suppressClick) { event.preventDefault(); suppressClick = false; return; }
        if (moved > 6) { event.preventDefault(); moved = 0; return; }
        openDetails(item);
      });
      cards.push({ element: card, normal, right, down });
    });
    updateSphere();
  }

  // Verbatim updateSphere from public/script.js (exact #world/#frontWorld nz > 0.10 split, matrix3d, weak perspective, --shade, --blur)
  function updateSphere() {
    const radius = Math.min(window.innerWidth * 0.42, window.innerHeight * 0.36) * 1.18;
    const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch), sinPitch = Math.sin(pitch);
    const cosRoll = Math.cos(roll), sinRoll = Math.sin(roll);
    function toView([x, y, z]) {
      const ax = x * cosYaw + z * sinYaw, az = z * cosYaw - x * sinYaw;
      const ay = y * cosPitch - az * sinPitch;
      return [ax * cosRoll - ay * sinRoll, ax * sinRoll + ay * cosRoll, y * sinPitch + az * cosPitch];
    }
    world.style.transform = 'none';
    const ordered = cards.map(card => {
      const [nx, ny, nz] = toView(card.normal);
      const depth = nz * radius;
      const perspective = Math.max(0.97, Math.min(1.03, 1800 / (1800 - depth * 0.32)));
      const frontness = (nz + 1) / 2;
      const size = perspective;
      const opacity = 0.58 + frontness * 0.42;
      const [rx, ry, rz] = toView(card.right);
      const [dx, dy, dz] = toView(card.down);
      const targetWorld = nz > 0.10 ? frontWorld : world;
      if (card.element.parentNode !== targetWorld) targetWorld.append(card.element);
      card.element.style.transform = `matrix3d(${rx},${ry},${rz},0,${dx},${dy},${dz},0,${nx},${ny},${nz},0,${nx * radius},${ny * radius},${depth},1) scale(${size})`;
      card.element.style.opacity = opacity.toFixed(2);
      card.element.style.setProperty('--shade', `${(0.28 * (1 - frontness)).toFixed(2)}`);
      card.element.style.setProperty('--blur', `${(0.38 * (1 - frontness)).toFixed(2)}px`);
      return { element: card.element, z: nz };
    });
    ordered.sort((a, b) => a.z - b.z).forEach((item, index) => { item.element.style.zIndex = String(index); });
  }

  // Auto-sleeping rAF loop (zero CPU ticks when idle or reduced-motion)
  function kickAnimate() {
    if (rafId || document.hidden || store.settings.reducedMotion) return;
    previousFrameTime = 0;
    rafId = requestAnimationFrame(animate);
  }
  function animate() {
    rafId = 0;
    if (document.hidden || store.settings.reducedMotion) return;
    const frameTime = performance.now();
    const frameScale = previousFrameTime ? Math.min(2.5, (frameTime - previousFrameTime) / 16.667) : 1;
    previousFrameTime = frameTime;
    if (!pointer && Math.hypot(velocityX, velocityY) > 0.00035) {
      const reachedPitchLimit = orbitView(velocityX * frameScale, velocityY * frameScale);
      const damping = Math.pow(0.94, frameScale);
      velocityX *= damping;
      velocityY = reachedPitchLimit ? 0 : velocityY * damping;
      updateSphere();
      kickAnimate();
    } else if (pointer) {
      updateSphere();
      kickAnimate();
    }
  }

  const preventSelection = event => { event.preventDefault(); };
  ['mousedown', 'dragstart', 'selectstart'].forEach(type => main.addEventListener(type, preventSelection));

  main.addEventListener('pointerdown', event => {
    if (event.target.closest('button') && event.target.closest('.sphere-card') === null) return;
    event.preventDefault();
    suppressClick = false;
    const bounds = stage.getBoundingClientRect();
    const dragScale = Math.max(1, Math.min(bounds.width, bounds.height) * 0.52);
    pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, dragScale,
      centerX: bounds.left + bounds.width / 2, centerY: bounds.top + bounds.height / 2,
      arc: null, card: event.target.closest('.sphere-card'),
    };
    moved = 0; velocityX = 0; velocityY = 0;
    stage.classList.add('dragging');
    try { main.setPointerCapture(event.pointerId); } catch {}
  });
  main.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    if (!dx && !dy) return;
    const turn = circularDrag(pointer, event.clientX, event.clientY);
    moved += Math.hypot(dx, dy);
    pointer.x = event.clientX; pointer.y = event.clientY;
    const elapsed = Math.max(8, event.timeStamp - pointer.time);
    pointer.time = event.timeStamp;
    if (turn !== null) {
      roll = Math.max(-maxRoll, Math.min(maxRoll, roll + turn));
      velocityX = 0; velocityY = 0;
    } else {
      const dragX = (dx * Math.cos(roll) + dy * Math.sin(roll)) / pointer.dragScale;
      const dragY = (dy * Math.cos(roll) - dx * Math.sin(roll)) / pointer.dragScale;
      const reachedPitchLimit = orbitView(dragX, dragY);
      const speedScale = (16.667 / elapsed) * 0.72;
      velocityX = dragX * speedScale + velocityX * 0.28;
      velocityY = reachedPitchLimit ? 0 : dragY * speedScale + velocityY * 0.28;
    }
    updateSphere();
  });
  const release = event => {
    if (pointer && (!event || pointer.id === event.pointerId) && moved <= 6 && pointer.card) {
      const item = activities[Number(pointer.card.dataset.index)];
      if (item) { openDetails(item); suppressClick = true; }
    }
    pointer = null;
    stage.classList.remove('dragging');
    if (Math.hypot(velocityX, velocityY) > 0.00035) kickAnimate();
  };
  main.addEventListener('pointerup', release);
  main.addEventListener('pointercancel', release);

  window.addEventListener('resize', updateSphere, { passive: true });
  container.querySelector('#spToneBtn').addEventListener('click', e => {
    sphereTone = sphereTone === 'blue' ? 'warm' : 'blue';
    spRoot.dataset.sphereTheme = sphereTone;
    e.currentTarget.textContent = sphereTone === 'warm' ? '科大蓝学术' : '暖色回忆';
    renderSphere();
  });
  container.querySelector('#spMenuBtn').addEventListener('click', () => {
    toast('拖动球面旋转（±60°），边缘划弧可滚转（±15°），点击照片打开叠卡故事');
  });
  container.querySelector('#spNewBtn').addEventListener('click', () => {
    openActivityEditor(null, async () => { activities = await fetchActivities(true); renderSphere(); });
  });
  container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));

  renderSphere();

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', updateSphere);
  };
}

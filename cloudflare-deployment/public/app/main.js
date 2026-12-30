import { CONFIG } from './config.js';
import { store, applySettingsToDOM, saveSettings, emit, initCursorTrail } from './store.js';
import { registerRoute, startRouter, navigate } from './router.js';
import { mountTopbar, updateTopbarActive } from './ui/topbar.js';
import { renderNavView } from './views/nav.js';
import { renderHomeView } from './views/home.js';
import { renderRouteView } from './views/route.js';
import { renderSectionView } from './views/section.js';
import { renderArchiveView } from './views/archive.js';
import { renderNotesView } from './views/notes.js';
import { renderProfileView } from './views/profile.js';
import { renderGalleryView } from './views/gallery.js';
import { renderSphereView } from './views/sphere.js';
import { toast } from './ui/dialog.js';

function placeholder(label, stage) {
  return (root) => {
    root.innerHTML = `
      <section class="placeholder-view dot-grid">
        <div class="placeholder-card">
          <div class="section-badge" style="margin-bottom:14px"><span class="ico">▤</span>${label}</div>
          <p style="margin:0 0 18px;font-size:13.5px">外壳、路由、鉴权与设计系统已就位。本模块将于 <strong>${stage}</strong> 完整落地。</p>
          <button class="btn-accent btn-sm" type="button" id="phNav">打开径向导航 [M] »</button>
        </div>
      </section>
    `;
    root.querySelector('#phNav').addEventListener('click', () => navigate('/nav'));
  };
}

applySettingsToDOM();
initCursorTrail();
mountTopbar(navigate);

registerRoute('/nav', renderNavView);
registerRoute('/home', renderHomeView);
registerRoute('/route', renderRouteView);
registerRoute('/section', renderSectionView);
registerRoute('/archive', renderArchiveView);
registerRoute('/notes', renderNotesView);
registerRoute('/profile', renderProfileView);
registerRoute('/gallery', renderGalleryView);
registerRoute('/sphere', renderSphereView);
registerRoute('/terminal', placeholder('班级终端', '阶段 6'));

// Global F12 debug interface
window.CS2_DEBUG = {
  config: CONFIG,
  store,
  go: r => navigate(r.startsWith('/') ? r : `/${r}`),
  setAccent(hex) { document.documentElement.style.setProperty('--accent', hex); return hex; },
  setSplitAngle(pct) { store.splitSkew = Math.max(0, Math.min(18, Number(pct))); document.documentElement.style.setProperty('--split-skew', `${store.splitSkew}%`); return store.splitSkew; },
  setReducedMotion(flag) { store.settings.reducedMotion = Boolean(flag); saveSettings(); return store.settings.reducedMotion; },
  setParallax(scale) { store.parallax = Math.max(0, Number(scale)); return store.parallax; },
  setParticles(flag) { store.settings.particles = Boolean(flag); saveSettings(); return store.settings.particles; },
  setHudOpacity(v) { const c = Math.max(0, Math.min(1, Number(v))); document.documentElement.style.setProperty('--hud-opacity', String(c)); return c; },
  setPrivacyMode(mode) {
    store.privacyMode = mode === 'real' ? 'real' : 'placeholder';
    emit('privacy', store.privacyMode);
    toast(`privacyMode -> ${store.privacyMode}`);
    return store.privacyMode;
  },
  help() {
    console.table([
      ['CS2_DEBUG.go(route)', '/home | /route | /section | /archive | /notes | /gallery | /sphere | /nav | /profile | /terminal'],
      ['CS2_DEBUG.setAccent(hex)', '替换主强调黄'],
      ['CS2_DEBUG.setSplitAngle(pct)', '调整活动档案斜切角度 (0..18)'],
      ['CS2_DEBUG.setReducedMotion(bool)', '切换减少动态效果'],
      ['CS2_DEBUG.setParticles(bool)', '开关粒子溶解'],
      ['CS2_DEBUG.setHudOpacity(0..1)', '调整 HUD 装饰层透明度'],
      ['CS2_DEBUG.setPrivacyMode(m)', 'placeholder | real（默认 placeholder）'],
    ]);
  },
};

startRouter(parsed => updateTopbarActive(parsed.path));
console.info('%c CS·2 V2 HUD %c F12 可调用 window.CS2_DEBUG.help()', 'background:#FFE500;color:#16181B;font-weight:700;padding:2px 6px', 'background:#1C1F23;color:#F3F3EE;padding:2px 6px');

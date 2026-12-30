import { CONFIG } from './config.js';

const SETTINGS_KEY = 'cs2_hud_settings_v1';
const ADMIN_TOKEN_KEY = 'classMemoryCloudflareAdminToken';

function safeGet(storage, key, fallback = '') {
  try { return storage?.getItem(key) ?? fallback; } catch { return fallback; }
}
function safeSet(storage, key, val) {
  try { storage?.setItem(key, val); } catch {}
}
function safeRemove(storage, key) {
  try { storage?.removeItem(key); } catch {}
}

const mediaReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };
let saved = {};
try { saved = JSON.parse(safeGet(window.localStorage, SETTINGS_KEY, '{}') || '{}') || {}; } catch {}

export const store = {
  settings: {
    sfx: Boolean(saved.sfx ?? false),
    reducedMotion: Boolean(saved.reducedMotion ?? mediaReduced.matches),
    cursorTrail: Boolean(saved.cursorTrail ?? false),
    theme: saved.theme === 'dark' ? 'dark' : 'light',
    marquee: saved.marquee !== false,
    particles: saved.particles !== false,
  },
  // Hard privacy boundary locked to placeholder until class consent
  privacyMode: CONFIG.privacyMode,
  parallax: 1,
  splitSkew: 6.5,
  activities: [],
  roster: [],
  currentUser: null,
  adminConnected: Boolean(safeGet(window.sessionStorage, ADMIN_TOKEN_KEY, '')),
  lastNonNavRoute: '/home',
};

let cachedAccentBright = '#2E9BFF';
function refreshAccentCache() {
  try {
    cachedAccentBright = getComputedStyle(document.documentElement).getPropertyValue('--accent-bright').trim() || '#2E9BFF';
  } catch {
    cachedAccentBright = '#2E9BFF';
  }
}

export function setCurrentUser(user) {
  store.currentUser = user && typeof user === 'object' ? user : null;
  emit('user', store.currentUser);
  emit('auth', isAdmin());
}

export function isAdmin() {
  return store.currentUser?.role === 'admin' || store.adminConnected;
}

export function canEditMember(apiName) {
  if (store.privacyMode === 'placeholder' || /^UNIT-\d+$/i.test(String(apiName || ''))) return false;
  if (isAdmin()) return true;
  if (!store.currentUser || store.currentUser.status !== 'active') return false;
  return Boolean(store.currentUser.displayName && store.currentUser.displayName === apiName);
}

const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function emit(event, payload) {
  for (const fn of listeners) {
    try { fn(event, payload); } catch {}
  }
}

export function saveSettings() {
  safeSet(window.localStorage, SETTINGS_KEY, JSON.stringify(store.settings));
  applySettingsToDOM();
  emit('settings', store.settings);
}

export function applySettingsToDOM() {
  document.documentElement.classList.toggle('reduced-motion', store.settings.reducedMotion);
  document.documentElement.setAttribute('data-theme', store.settings.theme);
  refreshAccentCache();
}

export function setAdminToken(token) {
  if (token) {
    safeSet(window.sessionStorage, ADMIN_TOKEN_KEY, token);
    store.adminConnected = true;
  } else {
    safeRemove(window.sessionStorage, ADMIN_TOKEN_KEY);
    store.adminConnected = false;
  }
  emit('auth', store.adminConnected);
}

export function getAdminToken() {
  return safeGet(window.sessionStorage, ADMIN_TOKEN_KEY, '');
}

let audioCtx = null;
export function playTick(freq = 880, dur = 0.032) {
  if (!store.settings.sfx || store.settings.reducedMotion) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.032, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + dur);
  } catch {}
}

let trailCanvas, trailCtx, trailPts = [], trailRaf = 0;
export function initCursorTrail() {
  trailCanvas = document.getElementById('cursorTrailCanvas');
  if (!trailCanvas) return;
  trailCtx = trailCanvas.getContext('2d');
  refreshAccentCache();
  const resize = () => { trailCanvas.width = window.innerWidth; trailCanvas.height = window.innerHeight; };
  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', e => {
    if (!store.settings.cursorTrail || store.settings.reducedMotion) return;
    trailPts.push({ x: e.clientX, y: e.clientY, life: 1 });
    if (trailPts.length > 26) trailPts.shift();
    if (!trailRaf && !document.hidden) trailRaf = requestAnimationFrame(tickTrail);
  }, { passive: true });
}

function tickTrail() {
  trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
  if (!store.settings.cursorTrail || store.settings.reducedMotion || document.hidden) {
    trailPts = []; trailRaf = 0; return;
  }
  trailPts = trailPts.filter(p => p.life > 0.04);
  for (let i = 0; i < trailPts.length; i++) {
    const p = trailPts[i];
    p.life *= 0.88;
    trailCtx.fillStyle = cachedAccentBright;
    trailCtx.globalAlpha = p.life * 0.55;
    const sz = 2 + p.life * 5;
    trailCtx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
  }
  trailCtx.globalAlpha = 1;
  if (trailPts.length) trailRaf = requestAnimationFrame(tickTrail);
  else trailRaf = 0;
}

mediaReduced.addEventListener?.('change', e => {
  store.settings.reducedMotion = e.matches;
  applySettingsToDOM();
  emit('settings', store.settings);
});

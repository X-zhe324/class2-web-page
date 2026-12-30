import { hasOpenDialog } from './ui/dialog.js';
import { store, playTick } from './store.js';

const routes = new Map();
let activeCleanup = null;
let currentRoute = null;
let renderToken = 0;

export function registerRoute(pattern, loader) {
  routes.set(pattern, loader);
}

export function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/home';
  const [pathPart, queryPart] = raw.split('?');
  const normalized = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  const segments = normalized.split('/').filter(Boolean);
  const base = segments.length ? `/${segments[0]}` : '/home';
  const param = segments[1] ? decodeURIComponent(segments.slice(1).join('/')) : '';
  const query = new URLSearchParams(queryPart || '');
  return { raw, path: base, param, query };
}

export function navigate(target) {
  const next = target.startsWith('#') ? target : `#${target}`;
  if (location.hash === next) {
    renderCurrentRoute();
  } else {
    location.hash = next;
  }
}

export async function renderCurrentRoute(onRouteChange) {
  const parsed = parseHash();
  const root = document.getElementById('viewRoot');
  if (!root) return;

  const token = ++renderToken;
  if (parsed.path !== '/nav') store.lastNonNavRoute = parsed.raw || '/home';
  const loader = routes.get(parsed.path) || routes.get('/home');
  if (!loader) return;

  if (typeof activeCleanup === 'function') {
    try { activeCleanup(); } catch {}
    activeCleanup = null;
  }

  document.body.classList.toggle('is-nav-open', parsed.path === '/nav');
  onRouteChange?.(parsed);
  currentRoute = parsed;

  root.innerHTML = '';
  const stage = document.createElement('div');
  stage.className = 'view-stage';
  root.appendChild(stage);

  const res = await loader(stage, { ...parsed, navigate });
  if (token !== renderToken) {
    if (typeof res === 'function') {
      try { res(); } catch {}
    }
    return;
  }
  if (typeof res === 'function') activeCleanup = res;
  root.classList.remove('view-enter');
  void root.offsetWidth;
  root.classList.add('view-enter');
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function startRouter(onRouteChange) {
  window.addEventListener('hashchange', () => renderCurrentRoute(onRouteChange));
  window.addEventListener('keydown', e => {
    if (e.target?.matches?.('input,textarea,select,[contenteditable="true"]')) return;
    if (hasOpenDialog()) return;
    if (e.key === 'j' || e.key === 'J') {
      e.preventDefault(); playTick(880); navigate('/terminal');
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault(); playTick(720);
      if (currentRoute?.path === '/nav') navigate(store.lastNonNavRoute || '/home');
      else navigate('/nav');
    } else if (e.key === 'Escape' && currentRoute?.path === '/nav') {
      navigate(store.lastNonNavRoute || '/home');
    }
  });
  if (!location.hash) {
    try { history.replaceState(null, '', '#/home'); } catch {}
  }
  renderCurrentRoute(onRouteChange);
}

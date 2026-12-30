import { CONFIG } from '../config.js';
import { store, subscribe, playTick, setCurrentUser, setAdminToken, isAdmin } from '../store.js';
import { logoutAccount } from '../api.js';
import { openGuideModal } from './guide-modal.js';
import { openAccountModal } from './account-modal.js';
import { toast, escapeHtml } from './dialog.js';

let clockTimer = 0;
const bjFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const ICON_DIAL = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`;
const ICON_TERM = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 17l6-5-6-5M12 19h8"/></svg>`;
const ICON_GEAR = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>`;

export function mountTopbar(navigate) {
  const bar = document.getElementById('topbar');
  if (!bar) return;

  // Borderless editorial floating topbar — 5 peer routes strictly per SITE_STRUCTURE.md
  bar.innerHTML = `
    <button class="tb-brand" type="button" data-nav="/home" aria-label="返回宇宙总览">
      <img src="/assets/svg/emblem-cs2.svg" alt="CS·2 班徽">
      <span class="tb-brand-text">
        <strong>${CONFIG.brandTitle}</strong>
        <small>CS·2 // USTC</small>
      </span>
    </button>

    <nav class="tb-nav" aria-label="主导航">
      <button type="button" data-nav="/home">宇宙总览</button>
      <button type="button" data-nav="/entry">班级回忆</button>
      <button type="button" data-nav="/community">社区交流</button>
      <button type="button" data-nav="/bulletin">公告栏</button>
      <button type="button" data-nav="/games">小游戏</button>
    </nav>

    <div class="tb-right">
      <div class="tb-auth-group" id="tbAuthSlot"></div>
      <div class="tb-clock" id="tbClock" aria-label="北京时间"><span class="pulse"></span><span>--:--:--</span></div>
      <button class="tb-icon-btn" type="button" data-nav="/terminal" title="班级终端 [J]" aria-label="班级终端">${ICON_TERM}</button>
      <button class="tb-icon-btn" type="button" data-nav="/nav" title="径向导航 [M]" aria-label="径向导航">${ICON_DIAL}</button>
      <button class="tb-icon-btn" type="button" id="tbGuideBtn" title="操作指南与设置" aria-label="操作指南与设置">${ICON_GEAR}</button>
    </div>
  `;

  bar.querySelectorAll('[data-nav]').forEach(el => {
    el.addEventListener('click', () => { playTick(960); navigate(el.dataset.nav); });
  });
  bar.querySelector('#tbGuideBtn').addEventListener('click', () => { playTick(740); openGuideModal(); });

  const renderAuth = () => {
    const slot = bar.querySelector('#tbAuthSlot');
    if (!slot) return;
    const u = store.currentUser;
    if (u) {
      const label = u.role === 'admin' ? '管理后台' : `${u.displayName || u.username}`;
      slot.innerHTML = `
        <button class="tb-user-btn" type="button" id="tbUserBtn">${escapeHtml(label)}</button>
        <button class="tb-auth-btn" type="button" id="tbLogoutBtn">退出</button>
      `;
      slot.querySelector('#tbUserBtn').addEventListener('click', () => {
        if (u.role === 'admin') navigate('/admin');
        else navigate(`/profile/${encodeURIComponent(u.displayName || '')}`);
      });
      slot.querySelector('#tbLogoutBtn').addEventListener('click', async () => {
        try { await logoutAccount(); } catch {}
        setCurrentUser(null);
        setAdminToken('');
        toast('已退出账号登录');
      });
    } else {
      slot.innerHTML = `
        <button class="tb-auth-btn" type="button" id="tbLoginBtn">登录</button>
        <button class="tb-auth-btn primary" type="button" id="tbRegBtn">加入</button>
      `;
      slot.querySelector('#tbLoginBtn').addEventListener('click', () => openAccountModal('login', navigate));
      slot.querySelector('#tbRegBtn').addEventListener('click', () => openAccountModal('register', navigate));
    }
    bar.querySelector('#tbGuideBtn')?.classList.toggle('admin-on', isAdmin());
  };

  renderAuth();
  subscribe(ev => {
    if (ev === 'auth' || ev === 'user') renderAuth();
  });

  const tickClock = () => {
    const el = bar.querySelector('#tbClock span:last-child');
    if (!el) return;
    el.textContent = bjFormatter.format(new Date());
  };
  tickClock();
  clearInterval(clockTimer);
  clockTimer = window.setInterval(tickClock, 1000);
}

export function updateTopbarActive(routePath) {
  const darkRoutes = ['/nav', '/sphere', '/gallery'];
  document.body.classList.toggle('is-dark', darkRoutes.includes(routePath));
  document.body.classList.toggle('is-archive-route', routePath === '/archive');
  const mapActive = ['/sphere', '/archive', '/notes', '/profile'].includes(routePath)
    ? '/entry'
    : (['/route', '/section'].includes(routePath) ? '/home' : routePath);
  document.querySelectorAll('#topbar .tb-nav button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === mapActive);
  });
}

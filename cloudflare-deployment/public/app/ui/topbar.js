import { CONFIG } from '../config.js';
import { store, subscribe, playTick, setCurrentUser, setAdminToken, isAdmin } from '../store.js';
import { logoutAccount } from '../api.js';
import { openGuideModal } from './guide-modal.js';
import { openAccountModal } from './account-modal.js';
import { toast, escapeHtml } from './dialog.js';

let clockTimer = 0;

export function mountTopbar(navigate) {
  const bar = document.getElementById('topbar');
  if (!bar) return;

  bar.innerHTML = `
    <button class="tb-brand" type="button" data-nav="/home" aria-label="返回宇宙总览">
      <img src="/assets/svg/emblem-cs2.svg" alt="CS·2 班徽">
      <span class="tb-brand-text">
        <strong>${CONFIG.brandTitle}</strong>
        <small>CS·2 · ENDFIELD</small>
      </span>
    </button>

    <nav class="tb-nav" aria-label="主导航">
      <button type="button" data-nav="/home"><span class="dot"></span>总览</button>
      <button type="button" data-nav="/entry"><span class="dot"></span>班级回忆</button>
      <button type="button" data-nav="/community"><span class="dot"></span>社区交流</button>
      <button type="button" data-nav="/bulletin"><span class="dot"></span>公告栏</button>
      <button type="button" data-nav="/games"><span class="dot"></span>小游戏</button>
      <button type="button" data-nav="/archive"><span class="dot"></span>活动档案</button>
      <button type="button" data-nav="/admin"><span class="dot"></span>管理后台</button>
    </nav>

    <div class="tb-right">
      <div class="tb-auth-group" id="tbAuthSlot"></div>
      <div class="tb-clock" id="tbClock" aria-label="北京时间"><span class="pulse"></span><span>--:--:--</span></div>
      <button class="tb-icon-btn" type="button" data-nav="/nav" title="径向导航 [M]" aria-label="径向导航">⌘</button>
      <button class="tb-icon-btn" type="button" id="tbGuideBtn" title="操作指南与设置" aria-label="操作指南与设置">⚙</button>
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
      const label = u.role === 'admin' ? '管理后台 ↗' : `${u.displayName || u.username}`;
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
        <button class="tb-auth-btn primary" type="button" id="tbRegBtn">加入社区</button>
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
    el.textContent = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(new Date());
  };
  tickClock();
  clearInterval(clockTimer);
  clockTimer = window.setInterval(tickClock, 1000);
}

export function updateTopbarActive(routePath) {
  const darkRoutes = ['/nav', '/sphere', '/gallery'];
  document.body.classList.toggle('is-dark', darkRoutes.includes(routePath));
  const mapActive = routePath === '/sphere' ? '/entry' : routePath;
  document.querySelectorAll('#topbar .tb-nav button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === mapActive);
  });
}

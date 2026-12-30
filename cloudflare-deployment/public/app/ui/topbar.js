import { CONFIG } from '../config.js';
import { store, subscribe, playTick } from '../store.js';
import { openGuideModal } from './guide-modal.js';

let clockTimer = 0;

export function mountTopbar(navigate) {
  const bar = document.getElementById('topbar');
  if (!bar) return;

  bar.innerHTML = `
    <button class="tb-brand" type="button" data-nav="/home" aria-label="返回 CS·2 首页">
      <img src="/assets/svg/emblem-cs2.svg" alt="CS·2 班徽">
      <span class="tb-brand-text">
        <strong>${CONFIG.brandTitle}</strong>
        <small>V2 HUD · CS·2</small>
      </span>
    </button>

    <nav class="tb-nav" aria-label="主导航">
      <button type="button" data-nav="/nav"><span class="dot"></span>导航</button>
      <button type="button" data-nav="/archive"><span class="dot"></span>活动档案</button>
      <button type="button" data-nav="/notes"><span class="dot"></span>同学手记</button>
      <button type="button" data-nav="/gallery"><span class="dot"></span>影像记录</button>
      <button type="button" data-nav="/profile"><span class="dot"></span>班级档案</button>
      <button type="button" data-nav="/terminal"><span class="dot"></span>终端</button>
    </nav>

    <div class="tb-right">
      <div class="tb-clock" id="tbClock" aria-label="北京时间"><span class="pulse"></span><span>--:--:--</span></div>
      <button class="tb-icon-btn" type="button" data-nav="/nav" title="栏目导航 [M]" aria-label="栏目导航">⌘</button>
      <button class="tb-icon-btn" type="button" id="tbGuideBtn" title="操作指南与设置" aria-label="操作指南与设置">⚙</button>
    </div>
  `;

  bar.querySelectorAll('[data-nav]').forEach(el => {
    el.addEventListener('click', () => { playTick(960); navigate(el.dataset.nav); });
  });
  bar.querySelector('#tbGuideBtn').addEventListener('click', () => { playTick(740); openGuideModal(); });

  const updateAuthDot = () => {
    bar.querySelector('#tbGuideBtn')?.classList.toggle('admin-on', store.adminConnected);
  };
  updateAuthDot();
  subscribe(ev => { if (ev === 'auth') updateAuthDot(); });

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
  const darkRoutes = ['/nav', '/sphere'];
  document.body.classList.toggle('is-dark', darkRoutes.includes(routePath));
  document.querySelectorAll('#topbar .tb-nav button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === routePath);
  });
}

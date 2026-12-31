import { CONFIG } from '../config.js';
import { store, saveSettings, playTick } from '../store.js';
import { logoutAdmin } from '../auth.js';
import { openDialog, toast } from './dialog.js';

export function openGuideModal() {
  const wrap = document.createElement('div');
  wrap.className = 'guide-grid';
  wrap.innerHTML = `
    <div class="guide-left">
      <h4>操作指南 / 快捷键</h4>
      <div class="shortcut-row"><span>打开 / 关闭径向导航转盘</span><span class="keycap">M</span></div>
      <div class="shortcut-row"><span>快捷进入班级终端</span><span class="keycap">J</span></div>
      <div class="shortcut-row"><span>切换场景 / 档案 / 手记 / 影像</span><span><span class="keycap">←</span> <span class="keycap">→</span></span></div>
      <div class="shortcut-row"><span>径向导航确认跳转</span><span class="keycap">Enter</span></div>
      <div class="shortcut-row"><span>关闭弹窗 / 退出当前面板</span><span class="keycap">Esc</span></div>
      <p style="margin:18px 0 0;font-size:11.5px;line-height:1.75;color:rgba(233,238,245,0.74)">
        <strong>非官方声明：</strong>${CONFIG.unofficialNotice}。<br>
        本站三地标主视觉为原创高精生图五角度序列；59 位同学在未获班级同意前强制以呼号占位（<code>UNIT-01..59</code>），前端已硬禁用占位态写接口。<br>
        <span style="opacity:.8"><strong>开源许可（MIT / GSAP）：</strong>动效与弹簧/底片/悬吊算法代码改编自 Yhmx6/YHMX（MIT License, © 2026 YHMX，未复制任何 CC BY-NC 图片/字体/音频）并集成 GSAP 3.15.1 本地 vendor；详见 <code>/app/THIRD_PARTY_NOTICES.txt</code>。</span>
      </p>
    </div>
    <div class="guide-right">
      <div class="toggle-row"><span>界面音效（Web Audio）</span><button class="switch ${store.settings.sfx ? 'on' : ''}" type="button" data-setting="sfx" role="switch" aria-checked="${store.settings.sfx}"></button></div>
      <div class="toggle-row"><span>减少动态效果</span><button class="switch ${store.settings.reducedMotion ? 'on' : ''}" type="button" data-setting="reducedMotion" role="switch" aria-checked="${store.settings.reducedMotion}"></button></div>
      <div class="toggle-row"><span>鼠标拖尾粒子</span><button class="switch ${store.settings.cursorTrail ? 'on' : ''}" type="button" data-setting="cursorTrail" role="switch" aria-checked="${store.settings.cursorTrail}"></button></div>
      <div class="toggle-row"><span>深色终端主题</span><button class="switch ${store.settings.theme === 'dark' ? 'on' : ''}" type="button" id="swDarkTheme" role="switch" aria-checked="${store.settings.theme === 'dark'}"></button></div>
      <div class="toggle-row"><span>全屏浏览</span><button class="btn-outline btn-sm" type="button" id="btnFullscreen">切换全屏</button></div>
      <div class="toggle-row"><span>管理员会话</span><button class="btn-outline btn-sm" type="button" id="btnLogoutAdmin">${store.adminConnected ? '退出管理员' : '未登录'}</button></div>
      <div class="toggle-row"><span>隐私保护策略</span><span class="tag-num" style="background:#14181F;color:#2E9BFF">强制占位 · UNIT-01..59</span></div>
      <button class="btn-accent" type="button" data-dialog-close style="width:100%;margin-top:8px">完成 »</button>
    </div>
  `;

  const handle = openDialog({
    title: '操作指南与终端设置',
    badge: 'SYS',
    content: wrap,
  });
  handle.bodyEl.style.padding = '0';

  wrap.querySelectorAll('[data-setting]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.setting;
      store.settings[k] = !store.settings[k];
      btn.classList.toggle('on', store.settings[k]);
      btn.setAttribute('aria-checked', String(store.settings[k]));
      saveSettings();
      playTick(store.settings[k] ? 1040 : 620);
    });
  });

  wrap.querySelector('#swDarkTheme').addEventListener('click', e => {
    store.settings.theme = store.settings.theme === 'dark' ? 'light' : 'dark';
    const on = store.settings.theme === 'dark';
    e.currentTarget.classList.toggle('on', on);
    e.currentTarget.setAttribute('aria-checked', String(on));
    saveSettings();
  });

  wrap.querySelector('#btnFullscreen').addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch { toast('当前浏览器不允许全屏切换'); }
  });

  wrap.querySelector('#btnLogoutAdmin').addEventListener('click', e => {
    logoutAdmin();
    e.currentTarget.textContent = '未登录';
  });
}

import { openDialog, escapeHtml, toast } from './ui/dialog.js';
import { setAdminToken, store } from './store.js';

export function promptAdminToken(hint = '请输入管理员密码', isError = false) {
  return new Promise(resolve => {
    let settled = false;
    const done = val => { if (!settled) { settled = true; resolve(val); } };
    const form = document.createElement('form');
    form.innerHTML = `
      <p style="margin:0 0 12px;font-size:13px;line-height:1.7;color:${isError ? '#c7321a' : '#3a3f46'}">${escapeHtml(hint)}</p>
      <div class="hud-field">
        <label for="cs2AdminPwd">ADMIN TOKEN（仅存于当前会话 sessionStorage）</label>
        <input id="cs2AdminPwd" class="hud-input" type="password" autocomplete="current-password" placeholder="输入管理员口令" required>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px">
        <button class="btn-outline btn-sm" type="button" data-auth-cancel>取消</button>
        <button class="btn-accent btn-sm" type="submit">验证并继续 »</button>
      </div>
    `;
    const handle = openDialog({
      title: '管理员身份验证',
      badge: 'AUTH',
      size: 'narrow',
      content: form,
      onClose: () => done(''),
    });
    form.querySelector('[data-auth-cancel]').addEventListener('click', () => { done(''); handle.close(); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const val = form.querySelector('#cs2AdminPwd').value.trim();
      if (!val) return;
      done(val);
      handle.close();
    });
  });
}

export function logoutAdmin() {
  if (!store.adminConnected) { toast('当前未登录管理员会话'); return; }
  setAdminToken('');
  toast('已退出管理员编辑会话');
}

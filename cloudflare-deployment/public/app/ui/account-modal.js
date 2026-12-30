import { loginAccount, registerAccount } from '../api.js';
import { setCurrentUser } from '../store.js';
import { openDialog, toast } from './dialog.js';

export function openAccountModal(initialTab = 'login', navigate) {
  let tab = initialTab === 'register' ? 'register' : 'login';

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="acct-tabs" role="tablist" aria-label="账号操作">
      <button type="button" class="acct-tab ${tab === 'login' ? 'active' : ''}" data-tab="login" role="tab" aria-selected="${tab === 'login'}">登录</button>
      <button type="button" class="acct-tab ${tab === 'register' ? 'active' : ''}" data-tab="register" role="tab" aria-selected="${tab === 'register'}">创建社区账号</button>
    </div>

    <form id="acctLoginForm" ${tab === 'login' ? '' : 'hidden'}>
      <div class="hud-field">
        <label for="acctIdent">用户名 / 手机号 / 邮箱</label>
        <input id="acctIdent" class="hud-input" name="identifier" required autocomplete="username" placeholder="输入用户名、手机号或邮箱">
      </div>
      <div class="hud-field">
        <label for="acctPwd">密码</label>
        <input id="acctPwd" class="hud-input" name="password" type="password" required autocomplete="current-password" placeholder="输入登录密码">
      </div>
      <p class="acct-msg" id="acctLoginMsg"></p>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap">
        <button class="btn-outline btn-sm" type="button" data-switch="register">还没有账号？现在申请加入</button>
        <button class="btn-accent btn-sm" type="submit" id="acctLoginSubmit">登录 »</button>
      </div>
    </form>

    <form id="acctRegisterForm" ${tab === 'register' ? '' : 'hidden'}>
      <div class="term-public-note">
        姓名必须与启程页名单完全一致，且每个姓名仅可绑定一个账号；注册后默认进入<strong>待审核</strong>状态。手机号和邮箱当前未验证，短信/邮件推送暂未启用。
      </div>
      <div class="acct-grid-2">
        <div class="hud-field">
          <label for="regName">真实姓名（需在名单中）</label>
          <input id="regName" class="hud-input" name="displayName" required minlength="2" maxlength="40" placeholder="与启程页名单一致">
        </div>
        <div class="hud-field">
          <label for="regUser">用户名（3–24 位）</label>
          <input id="regUser" class="hud-input" name="username" required pattern="[A-Za-z0-9_.-]{3,24}" placeholder="字母、数字、点/下划线/短横线">
        </div>
      </div>
      <div class="acct-grid-2">
        <div class="hud-field">
          <label for="regPhone">手机号</label>
          <input id="regPhone" class="hud-input" name="phone" required placeholder="例如 13800138000">
        </div>
        <div class="hud-field">
          <label for="regEmail">邮箱</label>
          <input id="regEmail" class="hud-input" name="email" type="email" required placeholder="name@example.com">
        </div>
      </div>
      <div class="acct-grid-2">
        <div class="hud-field">
          <label for="regPwd">密码（10–128 位含字母与数字）</label>
          <input id="regPwd" class="hud-input" name="password" type="password" required minlength="10" maxlength="128" autocomplete="new-password">
        </div>
        <div class="hud-field">
          <label for="regPwd2">确认密码</label>
          <input id="regPwd2" class="hud-input" name="passwordConfirm" type="password" required minlength="10" maxlength="128" autocomplete="new-password">
        </div>
      </div>
      <label class="acct-check">
        <input type="checkbox" name="dataConsent" required style="margin-top:3px">
        <span>我已阅读并同意账号资料使用说明（仅用于身份核验与班级社区管理，可联系管理员删除）。</span>
      </label>
      <label class="acct-check">
        <input type="checkbox" name="notificationOptIn" style="margin-top:3px">
        <span>（可选）同意未来接收班级通知，当前阶段不会发送短信或邮件。</span>
      </label>
      <p class="acct-msg" id="acctRegMsg"></p>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap">
        <button class="btn-outline btn-sm" type="button" data-switch="login">已有账号？返回登录</button>
        <button class="btn-accent btn-sm" type="submit" id="acctRegSubmit">提交注册申请 »</button>
      </div>
    </form>
  `;

  const handle = openDialog({
    title: tab === 'register' ? '创建班级社区账号' : '登录班级账号',
    badge: 'AUTH',
    content: wrap,
  });

  const loginForm = wrap.querySelector('#acctLoginForm');
  const regForm = wrap.querySelector('#acctRegisterForm');
  const loginMsg = wrap.querySelector('#acctLoginMsg');
  const regMsg = wrap.querySelector('#acctRegMsg');

  const switchTab = next => {
    tab = next === 'register' ? 'register' : 'login';
    loginForm.hidden = tab !== 'login';
    regForm.hidden = tab !== 'register';
    wrap.querySelectorAll('.acct-tab').forEach(b => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    const titleEl = handle.el.querySelector('.modal-head strong span:last-child');
    if (titleEl) titleEl.textContent = tab === 'register' ? '创建班级社区账号' : '登录班级账号';
    loginMsg.textContent = ''; regMsg.textContent = '';
    (tab === 'login' ? loginForm : regForm).querySelector('input')?.focus({ preventScroll: true });
  };

  wrap.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  wrap.querySelectorAll('[data-switch]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.switch)));

  loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    loginMsg.textContent = ''; loginMsg.classList.remove('err');
    const fd = new FormData(loginForm);
    const btn = wrap.querySelector('#acctLoginSubmit');
    btn.disabled = true; btn.textContent = '验证中…';
    try {
      const { user } = await loginAccount(String(fd.get('identifier') || '').trim(), String(fd.get('password') || ''));
      setCurrentUser(user);
      toast(user.role === 'admin' ? '管理员登录成功' : `欢迎回来，${user.displayName || user.username}`);
      handle.close();
      if (user.role === 'admin' && typeof navigate === 'function') navigate('/admin');
    } catch (err) {
      loginMsg.textContent = err.message || '登录未成功，请重试';
      loginMsg.classList.add('err');
    } finally {
      btn.disabled = false; btn.textContent = '登录 »';
    }
  });

  regForm.addEventListener('submit', async e => {
    e.preventDefault();
    regMsg.textContent = ''; regMsg.classList.remove('err');
    const values = Object.fromEntries(new FormData(regForm));
    if (values.password !== values.passwordConfirm) {
      regMsg.textContent = '两次输入的密码不一致';
      regMsg.classList.add('err');
      regForm.elements.passwordConfirm.focus();
      return;
    }
    const btn = wrap.querySelector('#acctRegSubmit');
    btn.disabled = true; btn.textContent = '提交中…';
    try {
      const res = await registerAccount({
        ...values,
        dataConsent: regForm.elements.dataConsent.checked,
        notificationOptIn: regForm.elements.notificationOptIn.checked,
      });
      regForm.reset();
      regMsg.textContent = res.message || '注册申请已提交，等待管理员核验后登录。';
    } catch (err) {
      regMsg.textContent = err.message || '注册申请未能提交，请重试';
      regMsg.classList.add('err');
    } finally {
      btn.disabled = false; btn.textContent = '提交注册申请 »';
    }
  });

  return handle;
}

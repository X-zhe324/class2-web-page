import { currentAccount, login, logout, registerAccount } from '/modules/auth-client.js';

const dialog = document.querySelector('#accountDialog');
const loginPane = document.querySelector('#loginPane');
const registerPane = document.querySelector('#registerPane');
const loginForm = document.querySelector('#loginForm');
const registerForm = document.querySelector('#registerForm');
const loginMessage = document.querySelector('#loginMessage');
const registerMessage = document.querySelector('#registerMessage');
const loginButton = document.querySelector('#loginOpen');
const registerButton = document.querySelector('#registerOpen');
const accountActions = document.querySelector('#accountActions');
const signedInActions = document.querySelector('#signedInActions');
const signedName = document.querySelector('#signedName');

function showPane(name) {
  const isRegister = name === 'register';
  dialog.setAttribute('aria-labelledby', isRegister ? 'registerTitle' : 'dialogTitle');
  loginPane.hidden = isRegister;
  registerPane.hidden = !isRegister;
  document.querySelector('#tabLogin').classList.toggle('is-active', !isRegister);
  document.querySelector('#tabRegister').classList.toggle('is-active', isRegister);
  document.querySelector('#tabLogin').setAttribute('aria-selected', String(!isRegister));
  document.querySelector('#tabRegister').setAttribute('aria-selected', String(isRegister));
  clearMessage(loginMessage);
  clearMessage(registerMessage);
  (isRegister ? registerForm : loginForm).querySelector('input')?.focus({ preventScroll: true });
}

function openDialog(name = 'login') {
  dialog.hidden = false;
  document.body.classList.add('dialog-open');
  showPane(name);
  document.querySelector('#dialogClose').focus({ preventScroll: true });
}

function closeDialog() {
  dialog.hidden = true;
  document.body.classList.remove('dialog-open');
}

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle('is-error', isError);
}

function clearMessage(element) {
  setMessage(element, '');
}

function setBusy(form, busy, label) {
  const button = form.querySelector('.form-submit');
  if (!button) return;
  if (busy) {
    button.dataset.originalLabel = button.firstChild.textContent.trim();
    button.disabled = true;
    button.firstChild.textContent = label;
  } else {
    button.disabled = false;
    button.firstChild.textContent = button.dataset.originalLabel || '提交';
  }
}

function renderAccount(user) {
  if (!user) {
    accountActions.hidden = false;
    signedInActions.hidden = true;
    return;
  }
  accountActions.hidden = true;
  signedInActions.hidden = false;
  signedName.textContent = user.role === 'admin' ? '管理员后台 ↗' : `${user.displayName || user.username} · 我的账号`;
  signedName.href = user.role === 'admin' ? '/admin/' : '#account';
  signedName.title = user.role === 'admin' ? '打开管理后台' : '已登录班级社区账号';
}

loginButton.addEventListener('click', () => openDialog('login'));
registerButton.addEventListener('click', () => openDialog('register'));
document.querySelectorAll('[data-open-register]').forEach((button) => button.addEventListener('click', () => openDialog('register')));
document.querySelectorAll('[data-switch-register]').forEach((button) => button.addEventListener('click', () => showPane('register')));
document.querySelectorAll('[data-switch-login]').forEach((button) => button.addEventListener('click', () => showPane('login')));
document.querySelector('#tabLogin').addEventListener('click', () => showPane('login'));
document.querySelector('#tabRegister').addEventListener('click', () => showPane('register'));
document.querySelector('#dialogClose').addEventListener('click', closeDialog);
dialog.addEventListener('click', (event) => { if (event.target === dialog) closeDialog(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !dialog.hidden) closeDialog(); });

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(loginMessage);
  const values = Object.fromEntries(new FormData(loginForm));
  setBusy(loginForm, true, '正在登录…');
  try {
    const { user } = await login(values.identifier, values.password);
    renderAccount(user);
    closeDialog();
    loginForm.reset();
    if (user.role === 'admin') window.location.assign('/admin/');
  } catch (error) {
    setMessage(loginMessage, error.message || '登录暂时未成功，请稍后重试。', true);
  } finally {
    setBusy(loginForm, false);
  }
});

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(registerMessage);
  const values = Object.fromEntries(new FormData(registerForm));
  const dataConsent = registerForm.elements.dataConsent.checked;
  const notificationOptIn = registerForm.elements.notificationOptIn.checked;
  if (values.password !== values.passwordConfirm) {
    setMessage(registerMessage, '两次输入的密码不一致，请再检查一下。', true);
    registerForm.elements.passwordConfirm.focus();
    return;
  }
  setBusy(registerForm, true, '正在提交…');
  try {
    const result = await registerAccount({ ...values, dataConsent, notificationOptIn });
    registerForm.reset();
    setMessage(registerMessage, result.message || '注册申请已提交。');
  } catch (error) {
    setMessage(registerMessage, error.message || '注册申请未能提交，请稍后重试。', true);
  } finally {
    setBusy(registerForm, false);
  }
});

document.querySelector('#logoutButton').addEventListener('click', async () => {
  try { await logout(); } finally { renderAccount(null); }
});

try {
  const { user } = await currentAccount();
  renderAccount(user);
} catch { renderAccount(null); }

if (new URLSearchParams(window.location.search).has('register')) openDialog('register');
else if (new URLSearchParams(window.location.search).has('login')) openDialog('login');
setupNeuralCanvas();

function setupNeuralCanvas() {
  const canvas = document.querySelector('#neuralCanvas');
  const context = canvas?.getContext('2d');
  if (!canvas || !context) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let animationFrame = 0;
  const points = [];

  function resize() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    points.length = 0;
    const count = width < 420 ? 23 : 39;
    for (let index = 0; index < count; index += 1) {
      points.push({ x: Math.random() * width, y: Math.random() * height, vx: (Math.random() - .5) * .18, vy: (Math.random() - .5) * .18, r: Math.random() * 1.4 + .55, phase: Math.random() * Math.PI * 2 });
    }
    draw(0);
  }

  function draw(time) {
    context.clearRect(0, 0, width, height);
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index];
      if (!reducedMotion) {
        point.x += point.vx;
        point.y += point.vy;
        if (point.x < 0 || point.x > width) point.vx *= -1;
        if (point.y < 0 || point.y > height) point.vy *= -1;
      }
      const pulse = reducedMotion ? .42 : .28 + (Math.sin(time * .0008 + point.phase) + 1) * .18;
      for (let otherIndex = index + 1; otherIndex < points.length; otherIndex += 1) {
        const other = points[otherIndex];
        const dx = point.x - other.x;
        const dy = point.y - other.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < 103) {
          context.strokeStyle = `rgba(121, 196, 225, ${(1 - distance / 103) * .115})`;
          context.lineWidth = .65;
          context.beginPath();
          context.moveTo(point.x, point.y);
          context.lineTo(other.x, other.y);
          context.stroke();
        }
      }
      context.fillStyle = `rgba(148, 224, 237, ${pulse})`;
      context.beginPath();
      context.arc(point.x, point.y, point.r, 0, Math.PI * 2);
      context.fill();
    }
    if (!reducedMotion) animationFrame = requestAnimationFrame(draw);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  window.addEventListener('pagehide', () => { cancelAnimationFrame(animationFrame); observer.disconnect(); }, { once: true });
  resize();
}

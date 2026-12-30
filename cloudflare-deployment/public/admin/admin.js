import { currentAccount, listAccounts, login, logout, updateAccount } from '/modules/auth-client.js';

const loginPanel = document.querySelector('#adminLogin');
const dashboard = document.querySelector('#adminDashboard');
const loginForm = document.querySelector('#adminLoginForm');
const passwordInput = document.querySelector('#adminPassword');
const loginMessage = document.querySelector('#adminLoginMessage');
const listMessage = document.querySelector('#adminListMessage');
const userList = document.querySelector('#adminUsers');
const countLabel = document.querySelector('#accountCount');
let currentFilter = 'pending';
let allAccounts = [];

function setSignedIn(isSignedIn) {
  loginPanel.hidden = isSignedIn;
  dashboard.hidden = !isSignedIn;
}

function showLoginError(message) {
  loginMessage.textContent = message;
}

async function openDashboard() {
  setSignedIn(true);
  await refreshAccounts();
}

async function checkSession() {
  try {
    const { user } = await currentAccount();
    if (user.role === 'admin') await openDashboard();
    else showLoginError('当前账号没有管理员权限，请使用站点管理员密钥登录。');
  } catch { setSignedIn(false); }
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  showLoginError('');
  const button = loginForm.querySelector('button');
  button.disabled = true;
  button.dataset.label = button.firstChild.textContent;
  button.firstChild.textContent = '验证中… ';
  try {
    const { user } = await login('admin', passwordInput.value);
    if (user.role !== 'admin') throw new Error('此账号没有管理员权限。');
    passwordInput.value = '';
    await openDashboard();
  } catch (error) {
    showLoginError(error.message || '登录失败，请检查管理员密钥。');
  } finally {
    button.disabled = false;
    button.firstChild.textContent = button.dataset.label || '进入管理台 ';
  }
});

document.querySelector('#adminLogout').addEventListener('click', async () => {
  await logout();
  setSignedIn(false);
});

document.querySelectorAll('[data-filter]').forEach((button) => {
  button.addEventListener('click', async () => {
    document.querySelectorAll('[data-filter]').forEach((tab) => tab.classList.toggle('is-current', tab === button));
    currentFilter = button.dataset.filter;
    renderUsers();
  });
});

userList.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-user-id]');
  if (!button) return;
  button.disabled = true;
  listMessage.textContent = '';
  try {
    const changes = button.dataset.field === 'role'
      ? { role: button.dataset.value }
      : { status: button.dataset.value };
    await updateAccount(button.dataset.userId, changes);
    await refreshAccounts();
  } catch (error) {
    listMessage.textContent = error.message || '账号状态更新失败。';
    button.disabled = false;
  }
});

async function refreshAccounts() {
  listMessage.textContent = '';
  countLabel.textContent = '正在读取账号资料…';
  try {
    const result = await listAccounts('all');
    allAccounts = result.users || [];
    renderUsers();
    const pending = allAccounts.filter((user) => user.status === 'pending').length;
    const active = allAccounts.filter((user) => user.status === 'active').length;
    const disabled = allAccounts.filter((user) => ['disabled', 'rejected'].includes(user.status)).length;
    document.querySelector('#pendingCount').textContent = String(pending);
    document.querySelector('#activeCount').textContent = String(active);
    document.querySelector('#disabledCount').textContent = String(disabled);
  } catch (error) {
    listMessage.textContent = error.message || '读取账号资料失败。';
    countLabel.textContent = '暂时无法读取';
  }
}

function renderUsers() {
  userList.replaceChildren();
  const visible = currentFilter === 'all'
    ? allAccounts
    : currentFilter === 'disabled'
      ? allAccounts.filter((user) => ['disabled', 'rejected'].includes(user.status))
      : allAccounts.filter((user) => user.status === currentFilter);
  countLabel.textContent = `显示 ${visible.length} 个账号 · 总计 ${allAccounts.length} 个`;
  if (!visible.length) {
    const empty = document.createElement('div');
    empty.className = 'admin-empty';
    empty.textContent = currentFilter === 'pending' ? '目前没有待审核的注册申请。' : '这个分类里还没有账号。';
    userList.append(empty);
    return;
  }
  for (const user of visible) userList.append(createUserCard(user));
}

function createUserCard(user) {
  const card = document.createElement('article');
  card.className = 'admin-user-card';
  const nameBlock = document.createElement('div');
  nameBlock.className = 'user-name-block';
  const displayName = document.createElement('div');
  displayName.className = 'user-display-name';
  displayName.textContent = user.displayName || '未填写姓名';
  const username = document.createElement('div');
  username.className = 'user-username';
  username.textContent = `@${user.username}`;
  const meta = document.createElement('div');
  meta.className = 'user-meta';
  const date = user.createdAt ? new Date(user.createdAt).toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }) : '时间未知';
  const statusName = ({ pending: '待审核', active: '已启用', disabled: '已停用', rejected: '已拒绝' })[user.status] || user.status;
  const roleName = user.role === 'moderator' ? '协管' : user.role === 'admin' ? '管理员' : '同学';
  meta.textContent = `${statusName} · ${roleName} · 申请时间 ${date} · ${user.notificationOptIn ? '同意后续班级通知' : '未订阅后续通知'}`;
  nameBlock.append(displayName, username, meta);

  const contact = document.createElement('div');
  contact.className = 'user-contact';
  const email = document.createElement('span');
  email.className = 'user-email';
  email.textContent = `${user.email} · ${user.emailVerified ? '已验证' : '未验证'}`;
  if (user.emailVerified) email.classList.add('is-verified');
  const phone = document.createElement('span');
  phone.className = 'user-phone';
  phone.textContent = `${user.phone} · ${user.phoneVerified ? '已验证' : '未验证'}`;
  if (user.phoneVerified) phone.classList.add('is-verified');
  contact.append(email, phone);

  const actions = document.createElement('div');
  actions.className = 'user-actions';
  if (user.status === 'pending') {
    actions.append(makeAction(user, 'active', '通过审核'), makeAction(user, 'rejected', '拒绝'));
  } else if (user.status === 'active') {
    actions.append(makeAction(user, 'disabled', '停用账号'));
    actions.append(makeAction(user, user.role === 'moderator' ? 'member' : 'moderator', user.role === 'moderator' ? '撤销协管' : '设为协管', 'role'));
  } else {
    actions.append(makeAction(user, 'active', '重新启用'));
  }
  card.append(nameBlock, contact, actions);
  return card;
}

function makeAction(user, value, label, field = 'status') {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.userId = user.id;
  button.dataset.field = field;
  button.dataset.value = value;
  if (field === 'status') button.dataset.status = value;
  button.textContent = label;
  return button;
}

await checkSession();

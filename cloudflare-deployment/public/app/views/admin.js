import { listAdminUsers, loginAccount, logoutAccount, updateAdminUser } from '../api.js';
import { store, setCurrentUser, setAdminToken } from '../store.js';
import { toast, escapeHtml } from '../ui/dialog.js';

const FILTERS = [
  ['pending', '待审核'],
  ['active', '已启用'],
  ['disabled', '已停用'],
  ['all', '全部账号'],
];

export async function renderAdminView(container, { navigate }) {
  let filter = 'pending';
  let allAccounts = [];

  container.innerHTML = `
    <section class="admin-view dot-grid" aria-label="管理后台">
      <div class="subpage-bar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <button class="btn-outline btn-sm" type="button" data-go="/home">← 返回总览</button>
          <div class="section-badge"><span class="ico">⊞</span>管理后台</div>
        </div>
        <button class="btn-outline btn-sm" type="button" id="admLogout" hidden>退出管理员会话</button>
      </div>

      <div id="admLoginBox" class="admin-login-box" hidden>
        <span class="tag-num">ADMIN ACCESS</span>
        <h2 style="margin:12px 0 8px">管理员身份验证</h2>
        <p style="margin:0 0 16px;font-size:13px;color:var(--ink-soft);line-height:1.7">使用站点管理员密钥（<code>ADMIN_TOKEN</code>）登录以审核社区账号申请。密码哈希不会展示给管理界面。</p>
        <form id="admLoginForm">
          <div class="hud-field">
            <label for="admPwd">管理员密钥</label>
            <input id="admPwd" class="hud-input" type="password" required autocomplete="current-password" placeholder="输入 ADMIN_TOKEN">
          </div>
          <p class="acct-msg err" id="admLoginMsg"></p>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
            <button class="btn-outline btn-sm" type="button" data-go="/home">返回总览</button>
            <button class="btn-accent btn-sm" type="submit" id="admLoginBtn">进入管理台 »</button>
          </div>
        </form>
      </div>

      <div id="admDashboard" hidden>
        <div class="admin-stats">
          <div class="admin-stat-card sakura"><strong id="admPending">0</strong><small>PENDING / 待审核</small></div>
          <div class="admin-stat-card"><strong id="admActive">0</strong><small>ACTIVE / 已启用</small></div>
          <div class="admin-stat-card"><strong id="admDisabled">0</strong><small>DISABLED / 已停用或拒绝</small></div>
        </div>

        <div class="subpage-bar" style="margin:16px 0 12px">
          <div class="admin-filters" id="admFilters"></div>
          <span class="mono" style="font-size:10.5px;color:var(--ink-soft)" id="admCount">—</span>
        </div>

        <p class="acct-msg err" id="admListMsg" style="margin-bottom:8px"></p>
        <div class="admin-users-list" id="admUsers"></div>
      </div>
    </section>
  `;

  const loginBox = container.querySelector('#admLoginBox');
  const dashboard = container.querySelector('#admDashboard');
  const logoutBtn = container.querySelector('#admLogout');
  const listMsg = container.querySelector('#admListMsg');

  const setSignedIn = (on) => {
    loginBox.hidden = on;
    dashboard.hidden = !on;
    logoutBtn.hidden = !on;
  };

  const renderFilters = () => {
    const el = container.querySelector('#admFilters');
    el.innerHTML = FILTERS.map(([k, label]) => `
      <button type="button" class="admin-filter-btn ${filter === k ? 'active' : ''}" data-f="${k}">${label}</button>
    `).join('');
    el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      filter = b.dataset.f; renderFilters(); renderUsers();
    }));
  };

  const renderUsers = () => {
    const listEl = container.querySelector('#admUsers');
    const visible = filter === 'all'
      ? allAccounts
      : (filter === 'disabled'
        ? allAccounts.filter(u => ['disabled', 'rejected'].includes(u.status))
        : allAccounts.filter(u => u.status === filter));
    container.querySelector('#admCount').textContent = `显示 ${visible.length} 个账号 · 总计 ${allAccounts.length} 个`;
    if (!visible.length) {
      listEl.innerHTML = `<div class="mono" style="padding:26px;border:1px dashed var(--line);text-align:center;color:var(--ink-soft);font-size:11px">${filter === 'pending' ? '目前没有待审核的注册申请。' : '该筛选分类下暂无账号。'}</div>`;
      return;
    }

    const statusLabel = { pending: '待审核', active: '已启用', disabled: '已停用', rejected: '已拒绝' };
    const roleLabel = { admin: '管理员', moderator: '协管', member: '同学' };

    listEl.innerHTML = visible.map(u => {
      const dt = u.createdAt ? new Date(u.createdAt).toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }) : '时间未知';
      const actions = u.status === 'pending'
        ? `<button class="btn-accent btn-sm" type="button" data-uid="${escapeHtml(u.id)}" data-field="status" data-val="active">通过审核</button>
           <button class="btn-danger btn-sm" type="button" data-uid="${escapeHtml(u.id)}" data-field="status" data-val="rejected">拒绝</button>`
        : (u.status === 'active'
          ? `<button class="btn-danger btn-sm" type="button" data-uid="${escapeHtml(u.id)}" data-field="status" data-val="disabled">停用账号</button>
             <button class="btn-outline btn-sm" type="button" data-uid="${escapeHtml(u.id)}" data-field="role" data-val="${u.role === 'moderator' ? 'member' : 'moderator'}">${u.role === 'moderator' ? '撤销协管' : '设为协管'}</button>`
          : `<button class="btn-accent btn-sm" type="button" data-uid="${escapeHtml(u.id)}" data-field="status" data-val="active">重新启用</button>`);
      return `
        <article class="admin-user-card">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong>${escapeHtml(u.displayName || '未填写姓名')}</strong>
              <span class="mono" style="font-size:11px;color:var(--accent)">@${escapeHtml(u.username)}</span>
              <span class="tag-num" style="${u.status === 'pending' ? 'background:var(--sakura);color:#14181F' : ''}">${statusLabel[u.status] || escapeHtml(u.status)}</span>
            </div>
            <div class="admin-user-meta">
              角色：${roleLabel[u.role] || escapeHtml(u.role)} · 申请时间：${escapeHtml(dt)} · ${u.notificationOptIn ? '同意后续通知' : '未订阅通知'}
            </div>
          </div>
          <div class="admin-user-contact">
            <span>邮箱：${escapeHtml(u.email)} · ${u.emailVerified ? '已验证' : '未验证'}</span>
            <span>手机：${escapeHtml(u.phone)} · ${u.phoneVerified ? '已验证' : '未验证'}</span>
          </div>
          <div class="admin-user-actions">${actions}</div>
        </article>
      `;
    }).join('');

    listEl.querySelectorAll('[data-uid]').forEach(btn => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        listMsg.textContent = '';
        const changes = btn.dataset.field === 'role' ? { role: btn.dataset.val } : { status: btn.dataset.val };
        try {
          await updateAdminUser(btn.dataset.uid, changes);
          toast('账号状态已更新');
          await refreshAccounts();
        } catch (err) {
          listMsg.textContent = err.message || '账号状态更新失败';
          btn.disabled = false;
        }
      });
    });
  };

  const refreshAccounts = async () => {
    listMsg.textContent = '';
    try {
      const res = await listAdminUsers('all');
      allAccounts = Array.isArray(res.users) ? res.users : [];
      container.querySelector('#admPending').textContent = String(allAccounts.filter(u => u.status === 'pending').length);
      container.querySelector('#admActive').textContent = String(allAccounts.filter(u => u.status === 'active').length);
      container.querySelector('#admDisabled').textContent = String(allAccounts.filter(u => ['disabled', 'rejected'].includes(u.status)).length);
      renderFilters();
      renderUsers();
    } catch (err) {
      listMsg.textContent = err.message || '暂时无法读取账号资料';
      if (err.status === 401 || err.status === 403) setSignedIn(false);
    }
  };

  container.querySelector('#admLoginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = container.querySelector('#admLoginMsg');
    msg.textContent = '';
    const pwd = container.querySelector('#admPwd').value;
    const btn = container.querySelector('#admLoginBtn');
    btn.disabled = true; btn.textContent = '验证中…';
    try {
      const { user } = await loginAccount('admin', pwd);
      if (user.role !== 'admin') throw new Error('此账号没有管理员权限');
      setCurrentUser(user);
      container.querySelector('#admPwd').value = '';
      setSignedIn(true);
      await refreshAccounts();
    } catch (err) {
      msg.textContent = err.message || '登录失败，请检查管理员密钥';
    } finally {
      btn.disabled = false; btn.textContent = '进入管理台 »';
    }
  });

  logoutBtn.addEventListener('click', async () => {
    try { await logoutAccount(); } catch {}
    setCurrentUser(null);
    setAdminToken('');
    setSignedIn(false);
    toast('已退出管理台');
  });

  container.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));

  if (store.currentUser?.role === 'admin') {
    setSignedIn(true);
    await refreshAccounts();
  } else {
    setSignedIn(false);
  }
}

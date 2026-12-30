import { errorResponse, json, requireRole } from './security.js';

export async function handleAdminRequest(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/api/admin/users' && request.method === 'GET') return listUsers(request, env, url);
  const match = url.pathname.match(/^\/api\/admin\/users\/([a-f\d-]{36})$/i);
  if (match && request.method === 'PATCH') return updateUser(request, env, match[1]);
  return null;
}

async function listUsers(request, env, url) {
  const access = await requireRole(request, env, 'admin');
  if (access.response) return access.response;
  const status = url.searchParams.get('status') || 'all';
  const allowed = new Set(['all', 'pending', 'active', 'disabled', 'rejected']);
  if (!allowed.has(status)) return errorResponse('筛选状态无效。', 400, 'invalid_status');
  const limit = Math.min(Math.max(Number.parseInt(url.searchParams.get('limit') || '200', 10) || 200, 1), 500);
  const query = status === 'all'
    ? 'SELECT id, username, display_name, phone, email, role, status, notification_opt_in, phone_verified_at, email_verified_at, created_at, approved_at FROM users ORDER BY created_at DESC LIMIT ?'
    : 'SELECT id, username, display_name, phone, email, role, status, notification_opt_in, phone_verified_at, email_verified_at, created_at, approved_at FROM users WHERE status = ? ORDER BY created_at DESC LIMIT ?';
  const result = status === 'all'
    ? await env.DB.prepare(query).bind(limit).all()
    : await env.DB.prepare(query).bind(status, limit).all();
  return json({ users: (result.results || []).map(publicAccount) });
}

async function updateUser(request, env, id) {
  const access = await requireRole(request, env, 'admin');
  if (access.response) return access.response;
  let input;
  try { input = await request.json(); } catch { return errorResponse('账号修改内容无法读取。', 400, 'invalid_request'); }
  const status = input?.status == null ? null : String(input.status);
  if (status !== null && !['active', 'disabled', 'rejected', 'pending'].includes(status)) return errorResponse('账号状态无效。', 400, 'invalid_status');
  const role = input?.role == null ? null : String(input.role);
  if (role !== null && !['member', 'moderator'].includes(role)) return errorResponse('此操作不能修改为该权限级别。', 403, 'role_change_denied');
  if (status === null && role === null) return errorResponse('没有需要更新的账号字段。', 400, 'empty_update');
  const before = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(id).first();
  if (!before) return errorResponse('没有找到该账号。', 404, 'user_not_found');
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE users SET status = COALESCE(?, status), role = COALESCE(?, role), updated_at = ?,
       approved_at = CASE WHEN ? = 'active' THEN COALESCE(approved_at, ?) ELSE approved_at END
     WHERE id = ?`,
  ).bind(status, role, now, status, now, id).run();
  if (status && status !== 'active') await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run();
  const row = await env.DB.prepare(
    'SELECT id, username, display_name, phone, email, role, status, notification_opt_in, phone_verified_at, email_verified_at, created_at, approved_at FROM users WHERE id = ?',
  ).bind(id).first();
  return json({ user: publicAccount(row) });
}

function publicAccount(row) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    phone: row.phone,
    email: row.email,
    role: row.role,
    status: row.status,
    notificationOptIn: Boolean(row.notification_opt_in),
    phoneVerified: Boolean(row.phone_verified_at),
    emailVerified: Boolean(row.email_verified_at),
    createdAt: row.created_at,
    approvedAt: row.approved_at,
  };
}

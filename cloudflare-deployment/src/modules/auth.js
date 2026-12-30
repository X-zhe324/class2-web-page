import {
  clearSessionCookie,
  constantTimeEqual,
  createOpaqueToken,
  errorResponse,
  hashToken,
  json,
  makePasswordRecord,
  readCookie,
  requireSession,
  sessionCookie,
  verifyPassword,
} from './security.js';

const SESSION_COOKIE = 'classmem_session';
const USER_SESSION_SECONDS = 60 * 60 * 24 * 14;
const ADMIN_SESSION_SECONDS = 60 * 60 * 12;

export async function handleAuthRequest(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/api/auth/register' && request.method === 'POST') return register(request, env);
  if (url.pathname === '/api/auth/login' && request.method === 'POST') return login(request, env);
  if (url.pathname === '/api/auth/logout' && request.method === 'POST') return logout(request, env);
  if (url.pathname === '/api/auth/me' && request.method === 'GET') return currentUser(request, env);
  return null;
}

async function register(request, env) {
  let input;
  try { input = await request.json(); } catch { return errorResponse('注册信息无法读取，请检查表单后重试。', 400, 'invalid_request'); }

  const displayName = String(input?.displayName || '').trim();
  const username = String(input?.username || '').trim();
  const phone = normalizePhone(input?.phone);
  const email = String(input?.email || '').trim().toLowerCase();
  const password = String(input?.password || '');
  const passwordConfirm = String(input?.passwordConfirm || '');
  const notificationOptIn = input?.notificationOptIn === true;
  const dataConsent = input?.dataConsent === true;

  if (displayName.length < 2 || displayName.length > 40) return errorResponse('请填写启程页名单中的真实姓名。', 400, 'invalid_name');
  let rosterNames;
  try {
    const rosterResponse = await env.ASSETS.fetch(new Request(new URL('/entry/names.json', request.url), { cache: 'no-store' }));
    if (!rosterResponse.ok) throw new Error('姓名名单读取失败');
    rosterNames = await rosterResponse.json();
    if (!Array.isArray(rosterNames) || rosterNames.some((name) => typeof name !== 'string')) throw new Error('姓名名单格式错误');
  } catch {
    return errorResponse('姓名名单暂时无法读取，请稍后再试。', 503, 'roster_unavailable');
  }
  if (!rosterNames.includes(displayName)) {
    return errorResponse('姓名必须与“启程”页名单中的姓名完全一致，每个姓名只能注册一个账号。', 400, 'name_not_in_roster');
  }
  if (!/^[A-Za-z0-9_.-]{3,24}$/.test(username)) return errorResponse('用户名需要为 3 到 24 位英文字母、数字、点、下划线或短横线。', 400, 'invalid_username');
  if (['admin', 'administrator', 'root', 'system'].includes(username.toLowerCase())) return errorResponse('这个用户名为系统保留，请换一个。', 400, 'reserved_username');
  if (!phone) return errorResponse('请输入有效的中国大陆或国际手机号。', 400, 'invalid_phone');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return errorResponse('请输入有效邮箱地址。', 400, 'invalid_email');
  if (password.length < 10 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return errorResponse('密码需为 10 到 128 位，并至少包含一个英文字母和一个数字。', 400, 'weak_password');
  }
  if (password !== passwordConfirm) return errorResponse('两次输入的密码不一致。', 400, 'password_mismatch');
  if (!dataConsent) return errorResponse('请确认已阅读并同意账号资料使用说明。', 400, 'consent_required');

  const duplicate = await env.DB.prepare(
    'SELECT id FROM users WHERE username = ? COLLATE NOCASE OR phone = ? OR email = ? COLLATE NOCASE OR display_name = ? LIMIT 1',
  ).bind(username, phone, email, displayName).first();
  if (duplicate) return errorResponse('姓名、用户名、手机号或邮箱已登记，请尝试登录或联系管理员。', 409, 'account_exists');

  // Count only well-formed, non-duplicate submissions so ordinary form corrections do not lock out the student.
  const limited = await enforceRateLimit(request, env, 'register-valid', 10, 60 * 60);
  if (limited) return limited;

  const { salt, hash } = await makePasswordRecord(password);
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  try {
    await env.DB.prepare(
      `INSERT INTO users
        (id, username, display_name, phone, email, password_salt, password_hash, role, status,
         notification_opt_in, data_consent_at, notification_consented_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'member', 'pending', ?, ?, ?, ?, ?)`,
    ).bind(id, username, displayName, phone, email, salt, hash, notificationOptIn ? 1 : 0, now, notificationOptIn ? now : null, now, now).run();
  } catch (error) {
    if (/unique|constraint/i.test(String(error?.message || error))) return errorResponse('姓名、用户名、手机号或邮箱已登记，请尝试登录或联系管理员。', 409, 'account_exists');
    throw error;
  }
  return json({
    ok: true,
    status: 'pending',
    message: '申请已提交，管理员核验后即可登录。手机号和邮箱尚未验证，消息推送暂未启用。',
    account: { id, username, displayName, email, phone, status: 'pending', role: 'member' },
  }, 201);
}

async function login(request, env) {
  const limited = await enforceRateLimit(request, env, 'login', 12, 15 * 60);
  if (limited) return limited;
  let input;
  try { input = await request.json(); } catch { return errorResponse('登录信息无法读取。', 400, 'invalid_request'); }
  const identifier = String(input?.identifier || input?.username || '').trim();
  const password = String(input?.password || '');
  if (!identifier || !password) return errorResponse('请输入用户名和密码。', 400, 'credentials_required');

  if (identifier.toLowerCase() === 'admin' && env.ADMIN_TOKEN && constantTimeEqual(password, env.ADMIN_TOKEN)) {
    const session = await createSession(env, '__admin__', ADMIN_SESSION_SECONDS);
    return loginResponse(request, session, {
      id: '__admin__', username: 'admin', displayName: '站点管理员', role: 'admin', status: 'active',
    }, ADMIN_SESSION_SECONDS);
  }

  const user = await env.DB.prepare(
    `SELECT id, username, display_name, email, phone, password_salt, password_hash, role, status
     FROM users WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE OR phone = ? LIMIT 1`,
  ).bind(identifier, identifier.toLowerCase(), normalizePhone(identifier) || identifier).first();
  if (!user || !(await verifyPassword(password, user.password_salt, user.password_hash))) {
    return errorResponse('账号或密码不正确。', 401, 'invalid_credentials');
  }
  if (user.status === 'pending') return errorResponse('注册申请仍在等待管理员核验。', 403, 'account_pending');
  if (user.status !== 'active') return errorResponse('此账号当前不可登录，请联系管理员。', 403, 'account_unavailable');

  const session = await createSession(env, user.id, USER_SESSION_SECONDS);
  return loginResponse(request, session, {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
  }, USER_SESSION_SECONDS);
}

async function currentUser(request, env) {
  const user = await requireSession(request, env);
  if (!user) return errorResponse('当前没有有效登录。', 401, 'authentication_required');
  return json({ user });
}

async function logout(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashToken(token)).run();
  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(request) });
}

async function createSession(env, userId, ttlSeconds) {
  const token = createOpaqueToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now.toISOString()).run();
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
  ).bind(await hashToken(token), userId, now.toISOString(), expiresAt).run();
  return token;
}

function loginResponse(request, token, user, ttlSeconds) {
  return json({ user }, 200, { 'Set-Cookie': sessionCookie(token, request, ttlSeconds) });
}

async function enforceRateLimit(request, env, action, maxAttempts, windowSeconds) {
  const address = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || 'unknown';
  const bucket = `${action}:${await hashToken(address)}`;
  const now = new Date();
  const previous = await env.DB.prepare('SELECT attempts, window_started_at FROM auth_rate_limits WHERE bucket = ?').bind(bucket).first();
  const startedAt = previous?.window_started_at ? Date.parse(previous.window_started_at) : 0;
  const withinWindow = Number.isFinite(startedAt) && now.getTime() - startedAt < windowSeconds * 1000;
  const attempts = withinWindow ? Number(previous.attempts || 0) : 0;
  if (attempts >= maxAttempts) return errorResponse('尝试次数较多，请稍后再试。', 429, 'rate_limited');
  const nextAttempts = attempts + 1;
  await env.DB.prepare(
    `INSERT INTO auth_rate_limits (bucket, attempts, window_started_at) VALUES (?, ?, ?)
     ON CONFLICT(bucket) DO UPDATE SET attempts = excluded.attempts, window_started_at = excluded.window_started_at`,
  ).bind(bucket, nextAttempts, withinWindow ? previous.window_started_at : now.toISOString()).run();
  return null;
}

function normalizePhone(value) {
  const input = String(value || '').trim().replace(/[\s()-]/g, '');
  if (/^1[3-9]\d{9}$/.test(input)) return `+86${input}`;
  if (/^\+861[3-9]\d{9}$/.test(input)) return input;
  if (/^\+[1-9]\d{7,14}$/.test(input)) return input;
  return '';
}

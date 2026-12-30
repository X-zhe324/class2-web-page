export async function requestJson(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  let payload;
  try { payload = await response.json(); } catch { payload = {}; }
  if (!response.ok) {
    const error = new Error(payload.error || `请求失败（${response.status}）`);
    error.status = response.status;
    error.code = payload.code;
    throw error;
  }
  return payload;
}

export function login(identifier, password) {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}

export function registerAccount(input) {
  return requestJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function currentAccount() {
  return requestJson('/api/auth/me');
}

export function logout() {
  return requestJson('/api/auth/logout', { method: 'POST', body: '{}' });
}

export function updateAccount(userId, changes) {
  return requestJson(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
}

export function listAccounts(status = 'all') {
  return requestJson(`/api/admin/users?status=${encodeURIComponent(status)}`);
}

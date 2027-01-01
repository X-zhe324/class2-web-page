import { CONFIG, buildPlaceholderRoster } from './config.js';
import { getAdminToken, setAdminToken, store } from './store.js';
import { promptAdminToken } from './auth.js';

export const OFFLINE_ACTIVITIES = [
  { id: 'sample-1', title: '迎新见面会', date: '2026-09-05', description: '新学期的第一场相聚，从自我介绍和一张合照开始。', cover: '/scenes/welcome.svg', photos: ['/scenes/welcome.svg', '/scenes/campus.svg'], sample: true },
  { id: 'sample-2', title: '校园秋日漫步', date: '2026-10-18', description: '沿着也西湖畔与樱花大道散步，把秋天和笑声一起收藏。', cover: '/scenes/autumn.svg', photos: ['/scenes/autumn.svg', '/scenes/friends.svg'], sample: true },
  { id: 'sample-3', title: '班级篮球友谊赛', date: '2026-11-02', description: '球场上的配合与呐喊，是属于我们的热烈下午。', cover: '/scenes/basketball.svg', photos: ['/scenes/basketball.svg', '/scenes/lights.svg'], sample: true },
  { id: 'sample-4', title: '冬日围炉分享', date: '2026-12-12', description: '热茶、点心和这一年的故事，慢慢聊到天色变暗。', cover: '/scenes/winter.svg', photos: ['/scenes/winter.svg', '/scenes/garden.svg'], sample: true },
  { id: 'sample-5', title: '期末加油自习日', date: '2026-12-18', description: '一起复习、互相打气，给忙碌的学期一个温暖收尾。', cover: '/scenes/study.svg', photos: ['/scenes/study.svg', '/scenes/books.svg'], sample: true },
  ...Array.from({ length: 23 }, (_, i) => {
    const scenes = ['books', 'campus', 'friends', 'garden', 'lights', 'friends', 'study', 'garden', 'lights', 'winter', 'campus', 'books', 'welcome', 'garden', 'study', 'friends', 'welcome', 'books', 'autumn', 'lights', 'winter', 'campus', 'garden'];
    const titles = ['图书馆小组讨论', '操场落日合照', '社团体验下午', '桂花树下聊天', '宿舍电影之夜', '班级生日祝福', '实验室初体验', '周末公园野餐', '迎新晚会后台', '冬至饺子时光', '晨光校园散步', '编程小组冲刺', '学期结束合影', '春日草坪聊天', '课程展示日', '校园集市逛展', '清晨早餐约会', '期中复习互助', '桂香小路合影', '小组项目庆功', '雪后校园散步', '新学期返校日', '春游出发合照'];
    const sc = scenes[i % scenes.length];
    const month = String((i % 4) + 9).padStart(2, '0');
    const day = String(((i * 3) % 26) + 1).padStart(2, '0');
    return {
      id: `sample-${i + 6}`,
      title: titles[i],
      date: `2026-${month}-${day}`,
      description: '和同学们一起度过的日常片段，值得放进班级相册慢慢回看。',
      cover: `/scenes/${sc}.svg`,
      photos: [`/scenes/${sc}.svg`, `/scenes/${scenes[(i + 2) % scenes.length]}.svg`],
      sample: true,
    };
  }),
];

/** Hard guard preventing placeholder UNIT-* records from polluting online D1 tables (Claude P0-2) */
function assertNotPlaceholderWrite(name) {
  if (store.privacyMode === 'placeholder' || /^UNIT-\d+$/i.test(String(name || '').trim())) {
    throw new Error('当前处于隐私占位模式，已禁止向线上写入占位编号数据。');
  }
}

export async function readJsonResponse(response, action = '请求') {
  const body = await response.text();
  if (!body.trim()) {
    throw new Error(`${action}失败（HTTP ${response.status}）：服务器未返回内容`);
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(response.ok
      ? `${action}失败：返回数据无法解析`
      : `${action}失败（HTTP ${response.status}）`);
  }
}

/** Dual-track auth fetch: sends HttpOnly session cookie (same-origin) + optional Bearer ADMIN_TOKEN */
export async function authorizedFetch(url, options = {}) {
  const sendWith = async (bearer) => fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
    },
  });

  let token = getAdminToken();
  let response = await sendWith(token);
  if (response.status !== 401) {
    if (token) setAdminToken(token);
    return response;
  }

  setAdminToken('');
  token = await promptAdminToken('当前会话无写入权限，请输入管理员密码或先登录本人账号');
  if (!token) throw new Error('已取消管理员验证');
  response = await sendWith(token);
  if (response.status !== 401) {
    setAdminToken(token);
    return response;
  }
  setAdminToken('');
  token = await promptAdminToken('管理员密码不正确，请重试', true);
  if (!token) throw new Error('已取消管理员验证');
  response = await sendWith(token);
  if (response.status !== 401) {
    setAdminToken(token);
    return response;
  }
  setAdminToken('');
  throw new Error('管理员密码不正确');
}

async function authRequestJson(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  let payload = {};
  try { payload = await res.json(); } catch {}
  if (!res.ok) {
    const err = new Error(payload.error || `请求失败（${res.status}）`);
    err.status = res.status;
    err.code = payload.code;
    throw err;
  }
  return payload;
}

export function fetchCurrentAccount() {
  return authRequestJson('/api/auth/me');
}
export function loginAccount(identifier, password) {
  return authRequestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
}
export function registerAccount(input) {
  return authRequestJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
export function logoutAccount() {
  return authRequestJson('/api/auth/logout', { method: 'POST', body: '{}' });
}
export function listAdminUsers(status = 'all') {
  return authRequestJson(`/api/admin/users?status=${encodeURIComponent(status)}`);
}
export function updateAdminUser(userId, changes) {
  return authRequestJson(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
}

export async function fetchActivities(force = false) {
  if (!force && store.activities.length) return store.activities;
  try {
    const res = await fetch('/api/activities', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const list = await readJsonResponse(res, '读取活动列表');
    if (!Array.isArray(list)) throw new Error('数据格式异常');
    store.activities = list.map(item => ({
      ...item,
      cover: String(item.cover || '').includes('undefined.svg') ? '/scenes/campus.svg' : item.cover,
      photos: Array.isArray(item.photos)
        ? item.photos.map(p => String(p || '').includes('undefined.svg') ? '/scenes/campus.svg' : p)
        : [],
    }));
  } catch {
    store.activities = OFFLINE_ACTIVITIES;
  }
  return store.activities;
}

export async function createActivity(formData) {
  const res = await authorizedFetch('/api/activities', { method: 'POST', body: formData });
  const data = await readJsonResponse(res, '新建活动');
  if (!res.ok) throw new Error(data.error || '新建活动失败');
  await fetchActivities(true);
  return data;
}

export async function updateActivity(id, formData) {
  const res = await authorizedFetch(`/api/activities/${encodeURIComponent(id)}`, { method: 'PUT', body: formData });
  const data = await readJsonResponse(res, '更新活动');
  if (!res.ok) throw new Error(data.error || '更新活动失败');
  await fetchActivities(true);
  return data;
}

export async function deleteActivity(id) {
  const res = await authorizedFetch(`/api/activities/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const data = await readJsonResponse(res, '删除活动');
  if (!res.ok) throw new Error(data.error || '删除活动失败');
  await fetchActivities(true);
  return data;
}

/** Always returns a valid non-empty array (Claude P1-20 fix) */
export async function fetchRoster(force = false) {
  if (!force && Array.isArray(store.roster) && store.roster.length && store.roster._mode === store.privacyMode) {
    return store.roster;
  }
  let list = buildPlaceholderRoster();
  if (store.privacyMode === 'real') {
    try {
      const res = await fetch('/entry/names.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const names = await readJsonResponse(res, '读取名册');
      if (Array.isArray(names) && names.length) {
        list = names.map((raw, i) => {
          const name = String(raw).trim();
          const num = String(i + 1).padStart(2, '0');
          return {
            slot: i + 1,
            num,
            unit: `UNIT-${num}`,
            displayName: name,
            apiName: name,
            isPlaceholder: false,
            highlight: i === CONFIG.featuredSlotIndex,
          };
        });
      }
    } catch {
      list = buildPlaceholderRoster();
    }
  }
  list._mode = store.privacyMode;
  store.roster = list;
  return list;
}

export async function fetchClassmateStory(name) {
  if (store.privacyMode === 'placeholder' || /^UNIT-\d+$/i.test(String(name || ''))) {
    return { name, pages: [], profile: {}, placeholder: true };
  }
  try {
    const res = await fetch(`/api/classmates/${encodeURIComponent(name)}`, { cache: 'no-store' });
    const data = await readJsonResponse(res, '读取同学故事');
    if (!res.ok) throw new Error(data.error || '读取失败');
    return { ...data, profile: data.profile && typeof data.profile === 'object' ? data.profile : {} };
  } catch {
    return { name, pages: [], profile: {}, offline: true };
  }
}

export async function saveClassmateStory(name, formData) {
  assertNotPlaceholderWrite(name);
  const res = await authorizedFetch(`/api/classmates/${encodeURIComponent(name)}`, { method: 'PUT', body: formData });
  const data = await readJsonResponse(res, '保存同学图文卡');
  if (!res.ok) throw new Error(data.error || '保存失败');
  return data;
}

export async function deleteClassmateStory(name) {
  assertNotPlaceholderWrite(name);
  const res = await authorizedFetch(`/api/classmates/${encodeURIComponent(name)}`, { method: 'DELETE' });
  const data = await readJsonResponse(res, '删除同学故事卡');
  if (!res.ok) throw new Error(data.error || '删除失败');
  return data;
}

export async function saveClassmateProfile(name, profile) {
  assertNotPlaceholderWrite(name);
  const res = await authorizedFetch(`/api/classmates/${encodeURIComponent(name)}/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  const data = await readJsonResponse(res, '保存个人介绍');
  if (!res.ok) throw new Error(data.error || '保存失败');
  return data;
}

export async function deleteClassmateProfile(name) {
  assertNotPlaceholderWrite(name);
  const res = await authorizedFetch(`/api/classmates/${encodeURIComponent(name)}/profile`, { method: 'DELETE' });
  const data = await readJsonResponse(res, '清空个人介绍');
  if (!res.ok) throw new Error(data.error || '删除失败');
  return data;
}

export async function fetchPublicMessagesV2Stub() {
  return { available: false, mode: 'localStorage', items: [] };
}

export async function compressImageFile(file, maxEdge = 2560) {
  const allowed = /^image\/(jpeg|png|webp|gif|avif)$/i;
  if (!allowed.test(file.type || '')) {
    throw new Error('不支持的图片格式，请上传 JPG、PNG、WebP、GIF 或 AVIF');
  }
  if (file.type === 'image/gif' || file.size <= 350 * 1024) {
    if (file.size > 12 * 1024 * 1024) throw new Error('单张照片不能超过 12 MB');
    return file;
  }
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  if (scale >= 1 && file.size <= 1.8 * 1024 * 1024) {
    bmp.close?.();
    return file;
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  const outType = file.type === 'image/png' ? 'image/webp' : file.type;
  const blob = await new Promise(res => canvas.toBlob(res, outType, 0.86));
  if (!blob || blob.size > 12 * 1024 * 1024) return file;
  const ext = outType === 'image/webp' ? 'webp' : (outType.split('/')[1] || 'jpg');
  const cleanName = (file.name || 'photo').replace(/\.[^.]+$/, '') + `.${ext}`;
  return new File([blob], cleanName, { type: outType });
}

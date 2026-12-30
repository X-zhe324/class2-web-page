import { handleAuthRequest } from './modules/auth.js';
import { handleAdminRequest } from './modules/admin.js';
import { requireRole, requireSession } from './modules/security.js';

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const IMAGE_TYPE = /^image\/(jpeg|png|webp|gif|avif)$/i;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      const authResponse = await handleAuthRequest(request, env);
      if (authResponse) return authResponse;
      const adminResponse = await handleAdminRequest(request, env);
      if (adminResponse) return adminResponse;

      if (url.pathname === '/api/activities') {
        if (request.method === 'GET') return listActivities(env);
        if (request.method === 'POST') {
          await requireAdmin(request, env);
          return createActivity(request, env);
        }
      }

      if (url.pathname.startsWith('/api/activities/')) {
        const id = decodeURIComponent(url.pathname.slice('/api/activities/'.length));
        if (!id || id.includes('/')) return json({ error: '活动不存在' }, 404);
        if (request.method === 'PUT') {
          await requireAdmin(request, env);
          return updateActivity(request, env, id);
        }
        if (request.method === 'DELETE') {
          await requireAdmin(request, env);
          return deleteActivity(env, id);
        }
      }

      if (url.pathname.startsWith('/api/classmates/')) {
        let name;
        const remainder = url.pathname.slice('/api/classmates/'.length);
        const isProfileRoute = remainder.endsWith('/profile');
        try {
          name = decodeURIComponent(isProfileRoute ? remainder.slice(0, -'/profile'.length) : remainder);
        } catch {
          return json({ error: '姓名格式不正确' }, 400);
        }
        if (!name || name.includes('/') || name.length > 40) return json({ error: '姓名格式不正确' }, 400);
        if (request.method === 'GET' && !isProfileRoute) return getClassmateStory(env, name);
        if (request.method === 'PUT' && isProfileRoute) {
          await requireClassmateEditor(request, env, name);
          return saveClassmateProfile(request, env, name);
        }
        if (request.method === 'DELETE' && isProfileRoute) {
          await requireClassmateEditor(request, env, name);
          return deleteClassmateProfile(env, name);
        }
        if (request.method === 'PUT' && !isProfileRoute) {
          await requireClassmateEditor(request, env, name);
          return saveClassmateStory(request, env, name);
        }
        if (request.method === 'DELETE') {
          await requireClassmateEditor(request, env, name);
          return deleteClassmateStory(env, name);
        }
      }

      if (url.pathname.startsWith('/uploads/')) {
        return serveUpload(env, url.pathname.slice('/uploads/'.length));
      }

      return env.ASSETS.fetch(request);
    } catch (error) {
      if (error instanceof Response) return error;
      console.error(error);
      return json({ error: error.message || '服务器暂时无法处理请求' }, 500);
    }
  },
};

function json(value, status = 200) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

async function requireAdmin(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  if (env.ADMIN_TOKEN && authorization === `Bearer ${env.ADMIN_TOKEN}`) return;
  if (!env.ADMIN_TOKEN) throw json({ error: '管理员密码尚未配置' }, 503);
  const access = await requireRole(request, env, 'admin');
  if (access.response) throw access.response;
}

async function requireClassmateEditor(request, env, name) {
  const authorization = request.headers.get('Authorization') || '';
  if (env.ADMIN_TOKEN && authorization === `Bearer ${env.ADMIN_TOKEN}`) return;

  const user = await requireSession(request, env);
  if (!user) throw json({ error: '请先登录后编辑同学故事。' }, 401);
  if (user.role === 'admin' || user.displayName === name) return;
  throw json({ error: '只能编辑与已登录账号姓名匹配的同学卡片。' }, 403);
}

async function listActivities(env) {
  const { results = [] } = await env.DB.prepare(
    'SELECT payload FROM activities ORDER BY sort_order ASC, id ASC',
  ).all();
  return json(results.map((row) => JSON.parse(row.payload)));
}

async function getActivity(env, id) {
  const row = await env.DB.prepare('SELECT payload FROM activities WHERE id = ?')
    .bind(id)
    .first();
  return row ? JSON.parse(row.payload) : null;
}

async function getClassmateStoryRecord(env, name) {
  const row = await env.DB.prepare('SELECT payload FROM classmate_stories WHERE name = ?')
    .bind(name)
    .first();
  return row ? JSON.parse(row.payload) : { name, pages: [], profile: {} };
}

async function getClassmateStory(env, name) {
  const story = await getClassmateStoryRecord(env, name);
  return json({ ...story, profile: story.profile && typeof story.profile === 'object' ? story.profile : {} });
}

const CLASSMATE_PROFILE_FIELDS = [
  'birthday', 'hometown', 'hobbies', 'signature', 'favoriteBook', 'favoriteMusic',
  'favoriteMovie', 'favoriteFood', 'favoriteGame', 'favoriteCharacter',
];

async function saveClassmateProfile(request, env, name) {
  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: '个人介绍数据无法读取' }, 400);
  }
  const story = await getClassmateStoryRecord(env, name);
  const profile = Object.fromEntries(CLASSMATE_PROFILE_FIELDS.map((field) => [
    field,
    String(input?.[field] || '').trim().slice(0, 600),
  ]));
  const updated = {
    ...story,
    name,
    pages: Array.isArray(story.pages) ? story.pages : [],
    profile,
    updatedAt: new Date().toISOString(),
  };
  if (updated.pages.length || CLASSMATE_PROFILE_FIELDS.some((field) => profile[field])) {
    await env.DB.prepare(
      'INSERT INTO classmate_stories (name, payload) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET payload = excluded.payload',
    ).bind(name, JSON.stringify(updated)).run();
  } else {
    await env.DB.prepare('DELETE FROM classmate_stories WHERE name = ?').bind(name).run();
  }
  return json(updated);
}

async function deleteClassmateProfile(env, name) {
  const story = await getClassmateStoryRecord(env, name);
  const updated = {
    ...story,
    name,
    pages: Array.isArray(story.pages) ? story.pages : [],
    profile: {},
    updatedAt: new Date().toISOString(),
  };
  if (updated.pages.length) {
    await env.DB.prepare(
      'INSERT INTO classmate_stories (name, payload) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET payload = excluded.payload',
    ).bind(name, JSON.stringify(updated)).run();
  } else {
    await env.DB.prepare('DELETE FROM classmate_stories WHERE name = ?').bind(name).run();
  }
  return json(updated);
}

async function saveClassmateStory(request, env, name) {
  const form = await request.formData();
  const uploadedKeys = [];
  const previous = await getClassmateStoryRecord(env, name);
  try {
    let manifest;
    try {
      manifest = JSON.parse(String(form.get('pageManifest') || '[]'));
    } catch {
      throw new Error('图文页数据无法读取，请重新编辑后保存。');
    }
    if (!Array.isArray(manifest) || manifest.length > 12) {
      throw new Error('每张同学卡片最多 12 页图文内容。');
    }

    const pages = [];
    for (let index = 0; index < manifest.length; index += 1) {
      const page = manifest[index] || {};
      const file = form.get(`pageImage${index}`);
      let image = String(page.image || '');
      if (file && typeof file.arrayBuffer === 'function' && file.size > 0) {
        if (file.size > MAX_IMAGE_BYTES) throw new Error(`第 ${index + 1} 页照片超过 12 MB。`);
        if (!IMAGE_TYPE.test(file.type || '')) {
          throw new Error(`第 ${index + 1} 页照片格式不受支持。请使用 JPG、PNG、WebP、GIF 或 AVIF。`);
        }
        const extension = ({
          'image/jpeg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp',
          'image/gif': 'gif',
          'image/avif': 'avif',
        })[file.type.toLowerCase()];
        const key = `${crypto.randomUUID()}.${extension}`;
        await env.STORY_IMAGES.put(key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type },
        });
        uploadedKeys.push(key);
        image = `/uploads/${key}`;
      }
      if (!image || (!image.startsWith('/scenes/') && !image.startsWith('/uploads/'))) {
        throw new Error(`第 ${index + 1} 页照片地址无效或尚未选择照片。`);
      }
      const text = String(page.text || '').trim();
      if (!text) throw new Error(`请为第 ${index + 1} 页填写文字。`);
      pages.push({ image, text });
    }

    const story = {
      ...previous,
      name,
      pages,
      updatedAt: new Date().toISOString(),
    };
    if (pages.length || CLASSMATE_PROFILE_FIELDS.some((field) => previous.profile?.[field])) {
      await env.DB.prepare(
        'INSERT INTO classmate_stories (name, payload) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET payload = excluded.payload',
      ).bind(name, JSON.stringify(story)).run();
    } else {
      await env.DB.prepare('DELETE FROM classmate_stories WHERE name = ?').bind(name).run();
    }
    await removeUnusedUploads(env, previous, story);
    return json(story);
  } catch (error) {
    await Promise.all(uploadedKeys.map((key) => env.STORY_IMAGES.delete(key)));
    throw error;
  }
}

async function deleteClassmateStory(env, name) {
  const previous = await getClassmateStoryRecord(env, name);
  await env.DB.prepare('DELETE FROM classmate_stories WHERE name = ?').bind(name).run();
  await removeUnusedUploads(env, previous, {});
  return json({ ok: true });
}

async function createActivity(request, env) {
  const form = await request.formData();
  const uploadedKeys = [];
  try {
    const item = await collectStoryItem(form, env, null, uploadedKeys);
    await env.DB.prepare('UPDATE activities SET sort_order = sort_order + 1').run();
    await env.DB.prepare(
      'INSERT INTO activities (id, sort_order, payload) VALUES (?, 0, ?)',
    ).bind(item.id, JSON.stringify(item)).run();
    return json(item, 201);
  } catch (error) {
    await Promise.all(uploadedKeys.map((key) => env.STORY_IMAGES.delete(key)));
    throw error;
  }
}

async function updateActivity(request, env, id) {
  const previous = await getActivity(env, id);
  if (!previous) return json({ error: '活动不存在' }, 404);

  const form = await request.formData();
  const uploadedKeys = [];
  try {
    const item = await collectStoryItem(form, env, previous, uploadedKeys);
    await env.DB.prepare('UPDATE activities SET payload = ? WHERE id = ?')
      .bind(JSON.stringify(item), id)
      .run();
    await removeUnusedUploads(env, previous, item);
    return json(item);
  } catch (error) {
    await Promise.all(uploadedKeys.map((key) => env.STORY_IMAGES.delete(key)));
    throw error;
  }
}

async function deleteActivity(env, id) {
  const previous = await getActivity(env, id);
  if (!previous) return json({ error: '活动不存在' }, 404);
  await env.DB.prepare('DELETE FROM activities WHERE id = ?').bind(id).run();
  await removeUnusedUploads(env, previous, {});
  return json({ ok: true });
}

async function collectStoryItem(form, env, previous, uploadedKeys) {
  const title = String(form.get('title') || '').trim();
  const date = String(form.get('date') || '').trim();
  const description = String(form.get('description') || '').trim();
  if (!title || !date || !description) {
    throw new Error('请填写卡片标题、日期和说明。');
  }

  let manifest;
  try {
    manifest = JSON.parse(String(form.get('pageManifest') || '[]'));
  } catch {
    throw new Error('图文页数据无法读取，请重新编辑后保存。');
  }
  if (!Array.isArray(manifest) || manifest.length < 1 || manifest.length > 12) {
    throw new Error('每张卡片需要 1 到 12 页图文内容。');
  }

  const pages = [];
  for (let index = 0; index < manifest.length; index += 1) {
    const page = manifest[index] || {};
    const file = form.get(`pageImage${index}`);
    let image = String(page.image || '');

    if (file && typeof file.arrayBuffer === 'function' && file.size > 0) {
      if (file.size > MAX_IMAGE_BYTES) throw new Error(`第 ${index + 1} 页照片超过 12 MB。`);
      if (!IMAGE_TYPE.test(file.type || '')) {
        throw new Error(`第 ${index + 1} 页照片格式不受支持。请使用 JPG、PNG、WebP、GIF 或 AVIF。`);
      }
      const extension = ({
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
        'image/avif': 'avif',
      })[file.type.toLowerCase()];
      const key = `${crypto.randomUUID()}.${extension}`;
      await env.STORY_IMAGES.put(key, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type },
      });
      uploadedKeys.push(key);
      image = `/uploads/${key}`;
    }

    if (!image) throw new Error(`第 ${index + 1} 页还没有选择照片。`);
    if (!image.startsWith('/scenes/') && !image.startsWith('/uploads/')) {
      throw new Error(`第 ${index + 1} 页照片地址无效。`);
    }
    const text = String(page.text || '').trim();
    if (!text) throw new Error(`请为第 ${index + 1} 页填写文字。`);
    pages.push({ image, text });
  }

  return {
    id: previous?.id || crypto.randomUUID(),
    title,
    date,
    description,
    cover: pages[0].image,
    photos: pages.map((page) => page.image),
    pages,
    sample: false,
  };
}

async function removeUnusedUploads(env, previous, next) {
  const retained = new Set([
    next.cover,
    ...(next.photos || []),
    ...(next.pages || []).map((page) => page.image),
  ].filter(Boolean));
  const candidates = [
    previous.cover,
    ...(previous.photos || []),
    ...(previous.pages || []).map((page) => page.image),
  ];
  const possibleOrphans = new Set(candidates
    .filter((image) => typeof image === 'string' && image.startsWith('/uploads/') && !retained.has(image))
    .map((image) => image.slice('/uploads/'.length)));
  if (!possibleOrphans.size) return;

  const referenced = new Set();
  const [activities, classmateStories] = await Promise.all([
    env.DB.prepare('SELECT payload FROM activities').all(),
    env.DB.prepare('SELECT payload FROM classmate_stories').all(),
  ]);
  for (const row of [...(activities.results || []), ...(classmateStories.results || [])]) {
    let item;
    try { item = JSON.parse(row.payload); } catch { continue; }
    const images = [item.cover, ...(item.photos || []), ...(item.pages || []).map((page) => page.image)];
    for (const image of images) {
      if (typeof image === 'string' && image.startsWith('/uploads/')) {
        referenced.add(image.slice('/uploads/'.length));
      }
    }
  }
  const safeToDelete = [...possibleOrphans].filter((key) => !referenced.has(key));
  await Promise.all(safeToDelete.map((key) => env.STORY_IMAGES.delete(key)));
}

async function serveUpload(env, encodedKey) {
  let key;
  try {
    key = decodeURIComponent(encodedKey);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(key)) return new Response('Not found', { status: 404 });
  const object = await env.STORY_IMAGES.get(key);
  if (!object) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  return new Response(object.body, { headers });
}

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from '../src/index.js';

const officialNames = JSON.parse(await readFile(new URL('../public/entry/names.json', import.meta.url), 'utf8'));
const records = new Map();
const classmateStories = new Map();
const storedImages = new Map();
const users = new Map();
const sessions = new Map();
const rateLimits = new Map();
let nextOrder = 1;
const env = {
  ADMIN_TOKEN: 'local-test-token',
  DB: {
    prepare(sql) {
      let values = [];
      return {
        bind(...bound) {
          values = bound;
          return this;
        },
        async all() {
          if (sql.startsWith('SELECT payload FROM classmate_stories')) {
            return { results: [...classmateStories.values()].map((payload) => ({ payload })) };
          }
          if (sql.includes('FROM users')) {
            const selected = values.length > 1
              ? [...users.values()].filter((user) => user.status === values[0])
              : [...users.values()];
            return { results: selected.slice(0, Number(values.at(-1))).map(({ password_hash, password_salt, ...user }) => ({ ...user })) };
          }
          return {
            results: [...records.values()]
              .sort((left, right) => left.sort_order - right.sort_order)
              .map((row) => ({ payload: row.payload })),
          };
        },
        async first() {
          if (sql.startsWith('SELECT payload FROM activities WHERE id = ?')) {
            const row = records.get(values[0]);
            return row ? { payload: row.payload } : null;
          }
          if (sql.startsWith('SELECT payload FROM classmate_stories WHERE name = ?')) {
            const payload = classmateStories.get(values[0]);
            return payload ? { payload } : null;
          }
          if (sql.startsWith('SELECT attempts, window_started_at FROM auth_rate_limits')) {
            return rateLimits.get(values[0]) || null;
          }
          if (sql.startsWith('SELECT user_id FROM sessions')) {
            const session = sessions.get(values[0]);
            return session && session.expires_at > values[1] ? { user_id: session.user_id } : null;
          }
          if (sql.startsWith('SELECT id FROM users WHERE username = ?')) {
            const [username, phone, email, displayName] = values;
            const user = [...users.values()].find((candidate) => candidate.username.toLowerCase() === username.toLowerCase() || candidate.phone === phone || candidate.email.toLowerCase() === email.toLowerCase() || candidate.display_name === displayName);
            return user ? { id: user.id } : null;
          }
          if (sql.startsWith('SELECT id, username, display_name, email, phone, password_salt')) {
            const [identifier, email, phone] = values;
            const user = [...users.values()].find((candidate) => candidate.username.toLowerCase() === identifier.toLowerCase() || candidate.email.toLowerCase() === email.toLowerCase() || candidate.phone === phone);
            return user ? { ...user } : null;
          }
          if (sql.startsWith('SELECT id FROM users WHERE id = ?')) {
            return users.has(values[0]) ? { id: values[0] } : null;
          }
          if (sql.startsWith('SELECT id, username, display_name, email, phone, role, status FROM users WHERE id = ?')) {
            const user = users.get(values[0]);
            if (!user) return null;
            const { password_hash, password_salt, ...publicUser } = user;
            return publicUser;
          }
          if (sql.startsWith('SELECT id, username, display_name, phone, email, role, status') && sql.includes('FROM users WHERE id = ?')) {
            const user = users.get(values[0]);
            if (!user) return null;
            const { password_hash, password_salt, ...publicUser } = user;
            return publicUser;
          }
          return null;
        },
        async run() {
          if (sql.startsWith('UPDATE activities SET sort_order = sort_order + 1')) {
            for (const row of records.values()) row.sort_order += 1;
          } else if (sql.startsWith('INSERT INTO activities')) {
            records.set(values[0], { sort_order: nextOrder++, payload: values[1] });
          } else if (sql.startsWith('UPDATE activities SET payload = ?')) {
            const row = records.get(values[1]);
            if (row) row.payload = values[0];
          } else if (sql.startsWith('DELETE FROM activities')) {
            records.delete(values[0]);
          } else if (sql.startsWith('INSERT INTO classmate_stories')) {
            classmateStories.set(values[0], values[1]);
          } else if (sql.startsWith('DELETE FROM classmate_stories')) {
            classmateStories.delete(values[0]);
          } else if (sql.startsWith('INSERT INTO users')) {
            users.set(values[0], {
              id: values[0], username: values[1], display_name: values[2], phone: values[3], email: values[4],
              password_salt: values[5], password_hash: values[6], role: 'member', status: 'pending',
              notification_opt_in: values[7], data_consent_at: values[8], notification_consented_at: values[9],
              created_at: values[10], updated_at: values[11], approved_at: null,
              phone_verified_at: null, email_verified_at: null,
            });
          } else if (sql.startsWith('INSERT INTO sessions')) {
            sessions.set(values[0], { user_id: values[1], created_at: values[2], expires_at: values[3] });
          } else if (sql.startsWith('DELETE FROM sessions WHERE expires_at <= ?')) {
            for (const [token, session] of sessions) if (session.expires_at <= values[0]) sessions.delete(token);
          } else if (sql.startsWith('DELETE FROM sessions WHERE token_hash = ?')) {
            sessions.delete(values[0]);
          } else if (sql.startsWith('DELETE FROM sessions WHERE user_id = ?')) {
            for (const [token, session] of sessions) if (session.user_id === values[0]) sessions.delete(token);
          } else if (sql.startsWith('INSERT INTO auth_rate_limits')) {
            rateLimits.set(values[0], { attempts: values[1], window_started_at: values[2] });
          } else if (sql.startsWith('UPDATE users SET status = COALESCE')) {
            const user = users.get(values[5]);
            if (user) {
              if (values[0] !== null) user.status = values[0];
              if (values[1] !== null) user.role = values[1];
              user.updated_at = values[2];
              if (values[3] === 'active' && !user.approved_at) user.approved_at = values[4];
            }
          }
        },
      };
    },
  },
  STORY_IMAGES: {
    async get(key) {
      const value = storedImages.get(key);
      if (!value) return null;
      return {
        body: value,
        httpEtag: 'test-etag',
        writeHttpMetadata(headers) { headers.set('Content-Type', 'image/png'); },
      };
    },
    async put(key, value) { storedImages.set(key, value); },
    async delete(key) { storedImages.delete(key); },
  },
  ASSETS: {
    async fetch(request) {
      if (new URL(request.url).pathname === '/entry/names.json') return Response.json(officialNames);
      return new Response(`asset-ok:${new URL(request.url).pathname}`);
    },
  },
};

const getResponse = await worker.fetch(new Request('https://test.local/api/activities'), env);
assert.equal(getResponse.status, 200);
assert.deepEqual(await getResponse.json(), []);

const deniedResponse = await worker.fetch(new Request('https://test.local/api/activities', { method: 'POST' }), env);
assert.equal(deniedResponse.status, 401);

const classmateName = '测试同学';
const classmateUrl = `https://test.local/api/classmates/${encodeURIComponent(classmateName)}`;
const emptyClassmateResponse = await worker.fetch(new Request(classmateUrl), env);
assert.deepEqual(await emptyClassmateResponse.json(), { name: classmateName, pages: [], profile: {} });
const deniedClassmateResponse = await worker.fetch(new Request(classmateUrl, { method: 'PUT' }), env);
assert.equal(deniedClassmateResponse.status, 401);

const classmateForm = new FormData();
classmateForm.set('pageManifest', JSON.stringify([{ image: '', text: '大家一起开启新的故事。' }]));
classmateForm.set('pageImage0', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }), 'story.png');
const saveClassmateResponse = await worker.fetch(new Request(classmateUrl, {
  method: 'PUT',
  headers: { Authorization: 'Bearer local-test-token' },
  body: classmateForm,
}), env);
assert.equal(saveClassmateResponse.status, 200);
const savedClassmateStory = await saveClassmateResponse.json();
assert.equal(savedClassmateStory.pages[0].text, '大家一起开启新的故事。');
const storyImageKey = savedClassmateStory.pages[0].image.slice('/uploads/'.length);
assert.equal(storedImages.has(storyImageKey), true);
const readClassmateResponse = await worker.fetch(new Request(classmateUrl), env);
assert.equal((await readClassmateResponse.json()).pages.length, 1);
const profileUrl = `${classmateUrl}/profile`;
const profileResponse = await worker.fetch(new Request(profileUrl, {
  method: 'PUT',
  headers: { Authorization: 'Bearer local-test-token', 'Content-Type': 'application/json' },
  body: JSON.stringify({ birthday: '2006-01-02', signature: '保持好奇，继续向前。', unknown: 'ignored' }),
}), env);
assert.equal(profileResponse.status, 200);
const savedProfile = await profileResponse.json();
assert.equal(savedProfile.profile.signature, '保持好奇，继续向前。');
assert.equal(savedProfile.profile.unknown, undefined);
assert.equal(storedImages.has(storyImageKey), true, 'Profile update must retain the classmate story image');
const deniedProfileDelete = await worker.fetch(new Request(profileUrl, { method: 'DELETE' }), env);
assert.equal(deniedProfileDelete.status, 401, 'Profile deletion must require admin authorization');
const deleteProfileResponse = await worker.fetch(new Request(profileUrl, {
  method: 'DELETE',
  headers: { Authorization: 'Bearer local-test-token' },
}), env);
assert.equal(deleteProfileResponse.status, 200);
const deletedProfile = await deleteProfileResponse.json();
assert.deepEqual(deletedProfile.profile, {});
assert.equal(deletedProfile.pages.length, 1, 'Deleting a profile must retain its story pages');
assert.equal(storedImages.has(storyImageKey), true, 'Deleting a profile must retain its story image');
const restoreProfileResponse = await worker.fetch(new Request(profileUrl, {
  method: 'PUT',
  headers: { Authorization: 'Bearer local-test-token', 'Content-Type': 'application/json' },
  body: JSON.stringify({ birthday: '2006-01-02', signature: '保持好奇，继续向前。' }),
}), env);
assert.equal(restoreProfileResponse.status, 200);
const editClassmateForm = new FormData();
editClassmateForm.set('pageManifest', JSON.stringify([{ image: savedClassmateStory.pages[0].image, text: '只改文字，照片仍要保留。' }]));
const editClassmateResponse = await worker.fetch(new Request(classmateUrl, {
  method: 'PUT',
  headers: { Authorization: 'Bearer local-test-token' },
  body: editClassmateForm,
}), env);
assert.equal(editClassmateResponse.status, 200);
assert.equal(storedImages.has(storyImageKey), true, 'Editing a story page must retain its referenced R2 image');
const profileStory = await worker.fetch(new Request(classmateUrl), env);
assert.equal((await profileStory.json()).profile.birthday, '2006-01-02');
const clearClassmateForm = new FormData();
clearClassmateForm.set('pageManifest', '[]');
const clearClassmateResponse = await worker.fetch(new Request(classmateUrl, {
  method: 'PUT',
  headers: { Authorization: 'Bearer local-test-token' },
  body: clearClassmateForm,
}), env);
assert.deepEqual((await clearClassmateResponse.json()).pages, []);
const profileAfterPageClear = await worker.fetch(new Request(classmateUrl), env);
assert.equal((await profileAfterPageClear.json()).profile.signature, '保持好奇，继续向前。');
assert.equal(storedImages.has(storyImageKey), false, 'Image is deleted after the final reference is removed');
const clearProfileResponse = await worker.fetch(new Request(profileUrl, {
  method: 'PUT',
  headers: { Authorization: 'Bearer local-test-token', 'Content-Type': 'application/json' },
  body: JSON.stringify({}),
}), env);
assert.equal(clearProfileResponse.status, 200);

const form = new FormData();
form.set('title', '部署冒烟测试');
form.set('date', '2026-12-24');
form.set('description', '本地 API 冒烟测试');
form.set('pageManifest', JSON.stringify([{ image: '/scenes/welcome.svg', text: '测试页' }]));
const createResponse = await worker.fetch(new Request('https://test.local/api/activities', {
  method: 'POST',
  headers: { Authorization: 'Bearer local-test-token' },
  body: form,
}), env);
assert.equal(createResponse.status, 201);
const created = await createResponse.json();
assert.equal(created.title, '部署冒烟测试');

const listResponse = await worker.fetch(new Request('https://test.local/api/activities'), env);
assert.equal((await listResponse.json()).length, 1);

const assetResponse = await worker.fetch(new Request('https://test.local/entry/'), env);
assert.equal(await assetResponse.text(), 'asset-ok:/entry/');

const rootResponse = await worker.fetch(new Request('https://test.local/'), env);
assert.equal(await rootResponse.text(), 'asset-ok:/');

const sphereResponse = await worker.fetch(new Request('https://test.local/sphere/'), env);
assert.equal(await sphereResponse.text(), 'asset-ok:/sphere/');

const portalPage = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
assert.match(portalPage, /敬我们身上<br><em>那不可战胜的夏天<\/em>/);
assert.match(portalPage, /青春永不退场/);
assert.match(portalPage, /id="registerForm"/);
assert.match(portalPage, /<label>真实姓名<input name="displayName"/);
assert.match(portalPage, /name="phone"/);
assert.match(portalPage, /name="email"/);
assert.match(portalPage, /name="passwordConfirm"/);
assert.match(portalPage, /请与“启程”页名单完全一致/);
assert.match(portalPage, /href="\/entry\/"/);
assert.match(portalPage, /aria-label="班级回忆"/);
assert.doesNotMatch(portalPage, /href="\/sphere\/"/, 'The photo sphere stays inside the class-memory branch.');
assert.match(portalPage, /href="\/community\/"/);
assert.match(portalPage, /href="\/bulletin\/"/);
assert.match(portalPage, /href="\/games\/"/);
assert.match(portalPage, /id="neuralCanvas"/);

const entryPage = await readFile(new URL('../public/entry/index.html', import.meta.url), 'utf8');
assert.match(entryPage, /class="entry-home-link" href="\/"/, 'The class-memory landing page must return to the cosmic overview.');
assert.match(entryPage, /class="start-button" href="\/sphere\/"/, 'The “启程” action opens the photo sphere inside class memories.');
for (const page of [entryPage]) {
  assert.match(page, /id="nameMarquee"/);
  assert.match(page, /id="personModal"/);
  assert.match(page, /id="personProfileForm"/);
  assert.match(page, /id="personProfileDelete"/);
  assert.match(page, /id="personEditButton" type="button" hidden/);
  assert.match(page, /id="personProfileEdit" type="button" hidden/);
  assert.match(page, /id="personProfileDelete" type="button" hidden/);
  assert.match(page, /src="\/entry\/entry\.js"/);
}
const entryScript = await readFile(new URL('../public/entry/entry.js', import.meta.url), 'utf8');
assert.match(entryScript, /currentUser\.displayName === activeName/);
assert.match(entryScript, /\/api\/auth\/me/);
const identityMigration = await readFile(new URL('../migrations/0004_classmate_identity.sql', import.meta.url), 'utf8');
assert.match(identityMigration, /CREATE UNIQUE INDEX[\s\S]*?display_name/i);
const spherePage = await readFile(new URL('../public/sphere/index.html', import.meta.url), 'utf8');
assert.match(spherePage, /href="\/entry\/" aria-label="返回班级回忆启程首页"/);
assert.match(spherePage, /href="\/" aria-label="返回宇宙总览"/, 'The sphere page must also return to the global overview.');
for (const pagePath of ['../public/community/index.html', '../public/bulletin/index.html', '../public/games/index.html']) {
  const page = await readFile(new URL(pagePath, import.meta.url), 'utf8');
  assert.match(page, /href="\/"[^>]*>[^<]*(返回总览|返回总站)/, pagePath + ' must include a visible return-to-overview control');
  assert.match(page, /aria-label="班级回忆" href="\/entry\/"/, pagePath + ' must treat class memories as a peer branch whose landing page is /entry/');
}
const adminPage = await readFile(new URL('../public/admin/index.html', import.meta.url), 'utf8');
assert.match(adminPage, /class="admin-back" href="\/">← 返回总览/);

for (let attempt = 0; attempt < 6; attempt += 1) {
  const invalidNameRegistration = await worker.fetch(new Request('https://test.local/api/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: '林同学', username: 'test-classmate', phone: '13800138000', email: 'test@example.com', password: 'safePassword123', passwordConfirm: 'safePassword123', dataConsent: true }),
  }), env);
  assert.equal(invalidNameRegistration.status, 400);
  assert.equal((await invalidNameRegistration.json()).code, 'name_not_in_roster');
}
assert.equal([...rateLimits.keys()].some((bucket) => bucket.startsWith('register-valid:')), false, 'Invalid form submissions do not consume registration attempts.');

const officialName = officialNames[0];
const badRegistrationResponse = await worker.fetch(new Request('https://test.local/api/auth/register', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ displayName: officialName, username: 'test-classmate', phone: '13800138000', email: 'test@example.com', password: 'safePassword123', passwordConfirm: 'differentPassword123', dataConsent: true }),
}), env);
assert.equal(badRegistrationResponse.status, 400);
assert.equal((await badRegistrationResponse.json()).code, 'password_mismatch');

const registrationResponse = await worker.fetch(new Request('https://test.local/api/auth/register', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ displayName: officialName, username: 'test-classmate', phone: '13800138000', email: 'test@example.com', password: 'safePassword123', passwordConfirm: 'safePassword123', dataConsent: true, notificationOptIn: true }),
}), env);
assert.equal(registrationResponse.status, 201);
const registered = await registrationResponse.json();
assert.equal(registered.account.status, 'pending');
assert.equal(registered.account.displayName, officialName);
assert.equal(registered.account.phone, '+8613800138000');
assert.equal(users.get(registered.account.id).notification_opt_in, 1);
assert.notEqual(users.get(registered.account.id).password_hash, 'safePassword123');

const duplicateNameRegistration = await worker.fetch(new Request('https://test.local/api/auth/register', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ displayName: officialName, username: 'another-classmate', phone: '13800138001', email: 'another@example.com', password: 'safePassword123', passwordConfirm: 'safePassword123', dataConsent: true }),
}), env);
assert.equal(duplicateNameRegistration.status, 409);
assert.equal((await duplicateNameRegistration.json()).code, 'account_exists');

const pendingLogin = await worker.fetch(new Request('https://test.local/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: 'test-classmate', password: 'safePassword123' }),
}), env);
assert.equal(pendingLogin.status, 403);
assert.equal((await pendingLogin.json()).code, 'account_pending');

const memberAdminDenied = await worker.fetch(new Request('https://test.local/api/admin/users'), env);
assert.equal(memberAdminDenied.status, 401);
const adminLogin = await worker.fetch(new Request('https://test.local/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: 'admin', password: env.ADMIN_TOKEN }),
}), env);
assert.equal(adminLogin.status, 200);
assert.equal((await adminLogin.json()).user.role, 'admin');
const adminCookie = adminLogin.headers.get('set-cookie').split(';')[0];
const adminList = await worker.fetch(new Request('https://test.local/api/admin/users?status=pending', { headers: { Cookie: adminCookie } }), env);
assert.equal(adminList.status, 200);
const pendingUsers = await adminList.json();
assert.equal(pendingUsers.users.length, 1);
assert.equal(pendingUsers.users[0].email, 'test@example.com');
assert.equal('password_hash' in pendingUsers.users[0], false);

const approveResponse = await worker.fetch(new Request(`https://test.local/api/admin/users/${registered.account.id}`, {
  method: 'PATCH', headers: { Cookie: adminCookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'active' }),
}), env);
assert.equal(approveResponse.status, 200);
assert.equal((await approveResponse.json()).user.status, 'active');
const promoteResponse = await worker.fetch(new Request(`https://test.local/api/admin/users/${registered.account.id}`, {
  method: 'PATCH', headers: { Cookie: adminCookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'moderator' }),
}), env);
assert.equal(promoteResponse.status, 200);
assert.equal((await promoteResponse.json()).user.role, 'moderator');
const rootRoleDenied = await worker.fetch(new Request(`https://test.local/api/admin/users/${registered.account.id}`, {
  method: 'PATCH', headers: { Cookie: adminCookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'admin' }),
}), env);
assert.equal(rootRoleDenied.status, 403);

const memberLogin = await worker.fetch(new Request('https://test.local/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: 'test-classmate', password: 'safePassword123' }),
}), env);
assert.equal(memberLogin.status, 200);
const memberCookie = memberLogin.headers.get('set-cookie').split(';')[0];
const memberMe = await worker.fetch(new Request('https://test.local/api/auth/me', { headers: { Cookie: memberCookie } }), env);
assert.equal((await memberMe.json()).user.username, 'test-classmate');
const nonAdminDenied = await worker.fetch(new Request('https://test.local/api/admin/users', { headers: { Cookie: memberCookie } }), env);
assert.equal(nonAdminDenied.status, 403);

const ownerProfileUrl = `https://test.local/api/classmates/${encodeURIComponent(officialName)}/profile`;
const ownProfileWrite = await worker.fetch(new Request(ownerProfileUrl, {
  method: 'PUT', headers: { Cookie: memberCookie, 'Content-Type': 'application/json' },
  body: JSON.stringify({ signature: '只编辑属于自己的卡片。' }),
}), env);
assert.equal(ownProfileWrite.status, 200, 'A signed-in classmate can edit the matching profile card.');
const ownerStoryForm = new FormData();
ownerStoryForm.set('pageManifest', '[]');
const ownStoryWrite = await worker.fetch(new Request(`https://test.local/api/classmates/${encodeURIComponent(officialName)}`, {
  method: 'PUT', headers: { Cookie: memberCookie }, body: ownerStoryForm,
}), env);
assert.equal(ownStoryWrite.status, 200, 'A signed-in classmate can edit the matching story card.');

const peerName = officialNames.find((name) => name !== officialName);
const peerProfileUrl = `https://test.local/api/classmates/${encodeURIComponent(peerName)}/profile`;
const peerProfileWrite = await worker.fetch(new Request(peerProfileUrl, {
  method: 'PUT', headers: { Cookie: memberCookie, 'Content-Type': 'application/json' },
  body: JSON.stringify({ signature: '不应写入他人的卡片。' }),
}), env);
assert.equal(peerProfileWrite.status, 403, 'A classmate cannot edit another student profile.');
const peerProfileDelete = await worker.fetch(new Request(peerProfileUrl, { method: 'DELETE', headers: { Cookie: memberCookie } }), env);
assert.equal(peerProfileDelete.status, 403, 'A classmate cannot delete another student profile.');
const peerStoryForm = new FormData();
peerStoryForm.set('pageManifest', '[]');
const peerStoryWrite = await worker.fetch(new Request(`https://test.local/api/classmates/${encodeURIComponent(peerName)}`, {
  method: 'PUT', headers: { Cookie: memberCookie }, body: peerStoryForm,
}), env);
assert.equal(peerStoryWrite.status, 403, 'A classmate cannot edit another student story card.');
const peerStoryDelete = await worker.fetch(new Request(`https://test.local/api/classmates/${encodeURIComponent(peerName)}`, {
  method: 'DELETE', headers: { Cookie: memberCookie },
}), env);
assert.equal(peerStoryDelete.status, 403, 'A classmate cannot delete another student story card.');
const adminPeerProfileWrite = await worker.fetch(new Request(peerProfileUrl, {
  method: 'PUT', headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
  body: JSON.stringify({ signature: '管理员可以管理所有姓名卡。' }),
}), env);
assert.equal(adminPeerProfileWrite.status, 200, 'An admin session can manage any profile card.');

console.log('Worker API smoke tests passed.');

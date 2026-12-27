import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from '../src/index.js';

const records = new Map();
const classmateStories = new Map();
const storedImages = new Map();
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
    async fetch(request) { return new Response(`asset-ok:${new URL(request.url).pathname}`); },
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

for (const pagePath of ['../public/index.html', '../public/entry/index.html']) {
  const page = await readFile(new URL(pagePath, import.meta.url), 'utf8');
  assert.match(page, /id="nameMarquee"/, `${pagePath} must include the homepage marquee`);
  assert.match(page, /id="personModal"/, `${pagePath} must include the story card dialog`);
  assert.match(page, /id="personProfileForm"/, `${pagePath} must include the profile editor`);
  assert.match(page, /id="personProfileDelete"/, `${pagePath} must include profile-card deletion`);
  assert.match(page, /src="\/entry\/entry\.js"/, `${pagePath} must load the entry page script`);
}

console.log('Worker API smoke tests passed.');

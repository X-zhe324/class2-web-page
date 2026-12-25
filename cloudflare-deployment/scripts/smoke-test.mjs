import assert from 'node:assert/strict';
import worker from '../src/index.js';

const records = new Map();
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
          }
        },
      };
    },
  },
  STORY_IMAGES: {
    async get() { return null; },
    async put() {},
    async delete() {},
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

console.log('Worker API smoke tests passed.');

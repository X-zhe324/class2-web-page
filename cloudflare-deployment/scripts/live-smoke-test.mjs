import { readFile } from 'node:fs/promises';
import process from 'node:process';

const base = process.env.WORKER_URL || 'https://class2-web-page.2068482091.workers.dev';
process.stdout.write('Admin token (hidden): ');
process.stdin.setRawMode(true);
process.stdin.resume();

const token = await new Promise((resolve, reject) => {
  let value = '';
  process.stdin.on('data', (chunk) => {
    for (const byte of chunk) {
      if (byte === 3) return reject(new Error('Cancelled'));
      if (byte === 13 || byte === 10) {
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write('\n');
        resolve(value);
        return;
      }
      if (byte === 127 || byte === 8) value = value.slice(0, -1);
      else value += String.fromCharCode(byte);
    }
  });
});

const headers = { Authorization: `Bearer ${token}` };
const listResponse = await fetch(`${base}/api/activities`);
if (!listResponse.ok) throw new Error(`GET activities failed: ${listResponse.status}`);
const before = await listResponse.json();

const form = new FormData();
form.set('title', '云端连通性检查');
form.set('date', '2026-12-25');
form.set('description', '自动创建并删除的部署检查卡片');
form.set('pageManifest', JSON.stringify([{ image: '', text: 'D1 和 R2 上传验证' }]));
const bytes = await readFile(new URL('../public/entry/school-emblem.png', import.meta.url));
form.set('pageImage0', new Blob([bytes], { type: 'image/png' }), 'school-emblem.png');

let created;
let storyName;
try {
  const createResponse = await fetch(`${base}/api/activities`, {
    method: 'POST',
    headers,
    body: form,
  });
  const body = await createResponse.json();
  if (!createResponse.ok) throw new Error(`POST activities failed: ${createResponse.status} ${JSON.stringify(body)}`);
  created = body;

  const imageResponse = await fetch(`${base}${created.cover}`);
  if (!imageResponse.ok) throw new Error(`R2 image read failed: ${imageResponse.status}`);
  const uploadedBytes = new Uint8Array(await imageResponse.arrayBuffer());
  if (uploadedBytes.length !== bytes.length) throw new Error('R2 image size mismatch');

  const deleteResponse = await fetch(`${base}/api/activities/${encodeURIComponent(created.id)}`, {
    method: 'DELETE',
    headers,
  });
  if (!deleteResponse.ok) throw new Error(`DELETE activity failed: ${deleteResponse.status}`);
  created = null;

  const after = await (await fetch(`${base}/api/activities`)).json();
  if (after.length !== before.length) throw new Error(`Activity count changed from ${before.length} to ${after.length}`);

  storyName = '线上验收临时同学';
  const classmateUrl = `${base}/api/classmates/${encodeURIComponent(storyName)}`;
  const initialStory = await (await fetch(classmateUrl)).json();
  if (initialStory.pages?.length) throw new Error('Temporary classmate name unexpectedly has an existing story');
  const storyForm = new FormData();
  storyForm.set('pageManifest', JSON.stringify([{ image: '', text: '线上同学故事卡测试' }]));
  storyForm.set('pageImage0', new Blob([bytes], { type: 'image/png' }), 'school-emblem.png');
  const storyResponse = await fetch(classmateUrl, { method: 'PUT', headers, body: storyForm });
  const story = await storyResponse.json();
  if (!storyResponse.ok || story.pages?.length !== 1) {
    throw new Error(`Classmate story save failed: ${storyResponse.status} ${JSON.stringify(story)}`);
  }
  const storyImageResponse = await fetch(`${base}${story.pages[0].image}`);
  if (!storyImageResponse.ok) throw new Error(`Classmate R2 image read failed: ${storyImageResponse.status}`);
  const profileResponse = await fetch(`${classmateUrl}/profile`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ birthday: '2006-01-02', signature: '线上个人介绍验收' }),
  });
  const profileResult = await profileResponse.json();
  if (!profileResponse.ok || profileResult.profile?.signature !== '线上个人介绍验收') {
    throw new Error(`Classmate profile save failed: ${profileResponse.status}`);
  }
  const deleteProfileResponse = await fetch(`${classmateUrl}/profile`, { method: 'DELETE', headers });
  const deleteProfileResult = await deleteProfileResponse.json();
  if (!deleteProfileResponse.ok || Object.keys(deleteProfileResult.profile || {}).length) {
    throw new Error(`Classmate profile delete failed: ${deleteProfileResponse.status}`);
  }
  if (deleteProfileResult.pages?.length !== 1) {
    throw new Error('Deleting the personal profile unexpectedly removed the classmate story pages');
  }
  const savedStory = await (await fetch(classmateUrl)).json();
  if (Object.keys(savedStory.profile || {}).length || savedStory.pages?.length !== 1) {
    throw new Error('Classmate profile deletion did not preserve only the story pages');
  }
  const clearStoryResponse = await fetch(classmateUrl, { method: 'DELETE', headers });
  if (!clearStoryResponse.ok) throw new Error(`Classmate story cleanup failed: ${clearStoryResponse.status}`);
  storyName = null;

  process.stdout.write(`Live test passed. D1 activities ${after.length}, R2 image upload/read/delete passed.\n`);
} finally {
  if (created?.id) {
    await fetch(`${base}/api/activities/${encodeURIComponent(created.id)}`, { method: 'DELETE', headers });
  }
  if (storyName) {
    await fetch(`${base}/api/classmates/${encodeURIComponent(storyName)}`, { method: 'DELETE', headers });
  }
}

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import process from 'node:process';

const root = resolve(import.meta.dirname, '..');
const base = (process.env.WORKER_URL || 'https://ustc2026cs2.com').replace(/\/$/, '');
const stamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const backupDir = join(root, 'backups', stamp);
const mediaDir = join(backupDir, 'media');
await mkdir(mediaDir, { recursive: true });

const adminPreflight = await fetch(`${base}/api/activities`, { method: 'POST' });
if (adminPreflight.status !== 401) {
  const detail = await adminPreflight.text();
  throw new Error(`Deployment stopped before changes because the admin write API is not ready (HTTP ${adminPreflight.status}): ${detail || 'expected HTTP 401 without a token'}`);
}

async function jsonRequest(path) {
  const response = await fetch(`${base}${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Backup check failed for ${path}: HTTP ${response.status}`);
  return response.json();
}

function d1Query(sql) {
  const result = spawnSync(process.execPath, [
    join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js'),
    'd1', 'execute', 'class-memory-2026cs2', '--remote', '--json', '--command', sql,
  ], { cwd: root, encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error(`Cannot read live D1 data: ${result.stderr || result.stdout}`);
  const parsed = JSON.parse(result.stdout);
  const rows = parsed?.[0]?.results;
  if (!Array.isArray(rows)) throw new Error('Cloudflare D1 returned an unexpected result');
  return rows;
}

function collectImages(value, result = new Set()) {
  if (typeof value === 'string' && value.startsWith('/uploads/')) result.add(value);
  return result;
}

function imageMime(bytes, name) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (String.fromCharCode(...bytes.slice(0, 6)).startsWith('GIF8')) return 'image/gif';
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' })[name.split('.').pop()?.toLowerCase()] || 'application/octet-stream';
}

let activities;
try {
  activities = await jsonRequest('/api/activities');
} catch {
  activities = d1Query('SELECT payload FROM activities ORDER BY sort_order ASC, id ASC').map((row) => JSON.parse(row.payload));
}
const names = await jsonRequest('/entry/names.json');
if (!Array.isArray(activities) || !Array.isArray(names)) throw new Error('Online data has an unexpected format');
let classmates;
try {
  classmates = [];
  for (const name of names) {
    const story = await jsonRequest(`/api/classmates/${encodeURIComponent(name)}`);
    if ((story.pages?.length || 0) || Object.values(story.profile || {}).some(Boolean)) classmates.push(story);
  }
} catch {
  classmates = d1Query('SELECT payload FROM classmate_stories ORDER BY name').map((row) => JSON.parse(row.payload));
}

const mediaUrls = new Set();
for (const item of [...activities, ...classmates]) {
  for (const url of [item.cover, ...(item.photos || []), ...(item.pages || []).map((page) => page.image)]) {
    collectImages(url, mediaUrls);
  }
}

const wrangler = join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const mediaHashes = new Map();
for (const url of mediaUrls) {
  const name = url.slice('/uploads/'.length);
  const target = join(mediaDir, name);
  const response = await fetch(`${base}${url}`, { cache: 'no-store' });
  let bytes;
  if (response.ok) {
    bytes = new Uint8Array(await response.arrayBuffer());
    await writeFile(target, bytes);
  } else {
    const result = spawnSync(process.execPath, [wrangler, 'r2', 'object', 'get', `class-memory-2026cs2-images/${name}`, '--remote', '--file', target], { cwd: root, stdio: 'inherit', windowsHide: true });
    if (result.status !== 0) throw new Error(`Cannot back up referenced image ${url}: HTTP ${response.status}, and its R2 object could not be read`);
    bytes = new Uint8Array(await readFile(target));
  }
  mediaHashes.set(url, createHash('sha256').update(bytes).digest('hex'));
}

await writeFile(join(backupDir, 'website-data.json'), JSON.stringify({ backedUpAt: new Date().toISOString(), activities, classmates }, null, 2));
const databaseBackup = join(backupDir, 'class-memory-2026cs2.sql');
const exportResult = spawnSync(process.execPath, [
  wrangler, 'd1', 'export', 'class-memory-2026cs2', '--remote', '--output', databaseBackup, '--skip-confirmation',
], { cwd: root, stdio: 'inherit', windowsHide: true });
if (exportResult.status !== 0) throw new Error(`D1 backup failed with exit code ${exportResult.status}`);

console.log(`Pre-deploy backup created at ${backupDir}`);
const migrationResult = spawnSync(process.execPath, [
  wrangler, 'd1', 'migrations', 'apply', 'class-memory-2026cs2', '--remote', '--force',
], { cwd: root, stdio: 'inherit', windowsHide: true });
if (migrationResult.status !== 0) throw new Error(`Remote D1 migration failed with exit code ${migrationResult.status}`);
const usersBeforeDeploy = Number(d1Query('SELECT COUNT(*) AS count FROM users')[0]?.count || 0);
const deployResult = spawnSync(process.execPath, [wrangler, 'deploy'], {
  cwd: root,
  stdio: 'inherit',
  windowsHide: true,
});
if (deployResult.status !== 0) throw new Error(`Worker deployment failed with exit code ${deployResult.status}`);

let afterActivities;
try {
  afterActivities = await jsonRequest('/api/activities');
} catch {
  afterActivities = d1Query('SELECT payload FROM activities ORDER BY sort_order ASC, id ASC').map((row) => JSON.parse(row.payload));
}
if (JSON.stringify(afterActivities) !== JSON.stringify(activities)) {
  throw new Error('Deployment changed D1 activities. Use the pre-deploy backup to restore data.');
}
let afterClassmates;
try {
  afterClassmates = [];
  for (const name of names) {
    const story = await jsonRequest(`/api/classmates/${encodeURIComponent(name)}`);
    if ((story.pages?.length || 0) || Object.values(story.profile || {}).some(Boolean)) afterClassmates.push(story);
  }
} catch {
  afterClassmates = d1Query('SELECT payload FROM classmate_stories ORDER BY name').map((row) => JSON.parse(row.payload));
}
if (JSON.stringify(afterClassmates) !== JSON.stringify(classmates)) {
  throw new Error('Deployment changed D1 classmate profiles. Use the pre-deploy backup to restore data.');
}
const usersAfterDeploy = Number(d1Query('SELECT COUNT(*) AS count FROM users')[0]?.count || 0);
if (usersAfterDeploy !== usersBeforeDeploy) {
  throw new Error(`Deployment changed the account count from ${usersBeforeDeploy} to ${usersAfterDeploy}. Review the D1 backup at ${backupDir}.`);
}
const adminProbe = await fetch(`${base}/api/activities`, { method: 'POST' });
if (adminProbe.status !== 401) {
  const detail = await adminProbe.text();
  throw new Error(`Deployment admin-write check failed with HTTP ${adminProbe.status}: ${detail || 'expected HTTP 401 when no token is provided'}`);
}
for (const [url, expectedHash] of mediaHashes) {
  let response = await fetch(`${base}${url}`, { cache: 'no-store' });
  let hash = response.ok
    ? createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex')
    : null;
  if (hash !== expectedHash) {
    const name = url.slice('/uploads/'.length);
    const mime = imageMime(new Uint8Array(await readFile(join(mediaDir, name))), name);
    const restore = spawnSync(process.execPath, [wrangler, 'r2', 'object', 'put', `class-memory-2026cs2-images/${name}`, '--remote', '--file', join(mediaDir, name), '--content-type', mime], { cwd: root, stdio: 'inherit', windowsHide: true });
    if (restore.status !== 0) throw new Error(`Deployment changed or removed image ${url}, and automatic R2 restore failed`);
    response = await fetch(`${base}${url}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Restored image is not available through the Worker: ${url}`);
    hash = createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex');
    if (hash !== expectedHash) throw new Error(`Restored image bytes differ from the pre-deploy backup: ${url}`);
  }
}

console.log(`Safe deploy verified ${activities.length} activities, ${classmates.length} classmate profiles, ${usersAfterDeploy} accounts, and ${mediaHashes.size} uploaded images.`);

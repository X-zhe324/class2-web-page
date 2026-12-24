import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const activities = JSON.parse(readFileSync(resolve(root, 'seed-data/activities.json'), 'utf8'));
const sqlString = (value) => `'${String(value).replaceAll("'", "''")}'`;

const statements = [
  '-- Initial class-memory activity data. Apply once to the remote D1 database.',
  'CREATE TABLE IF NOT EXISTS activities (id TEXT PRIMARY KEY, sort_order INTEGER NOT NULL, payload TEXT NOT NULL);',
  ...activities.map((activity, index) => {
    const payload = JSON.stringify(activity);
    return `INSERT INTO activities (id, sort_order, payload) VALUES (${sqlString(activity.id)}, ${index}, ${sqlString(payload)});`;
  }),
  '',
];

writeFileSync(resolve(root, 'migrations/0001_init.sql'), statements.join('\n'), 'utf8');
console.log(`Generated initial D1 migration for ${activities.length} activities.`);

/**
 * One-shot script to create the three RPG agent groups: mestre, zoe, rafael.
 * Uses NanoClaw's SQLite DB and filesystem structure directly.
 */
import Database from 'better-sqlite3';
import { randomBytes } from 'crypto';
import { mkdirSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const PROJECT_ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const DB_PATH = join(PROJECT_ROOT, 'data', 'v2.db');
const GROUPS_DIR = join(PROJECT_ROOT, 'groups');
const DATA_DIR = join(PROJECT_ROOT, 'data');

const db = new Database(DB_PATH);

const DEFAULT_SETTINGS = JSON.stringify(
  {
    env: {
      CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS: '1',
      CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: '1',
      CLAUDE_CODE_DISABLE_AUTO_MEMORY: '0',
    },
  },
  null,
  2,
) + '\n';

const DEFAULT_CONTAINER_CONFIG = JSON.stringify({ skills: [] }, null, 2) + '\n';

function makeId() {
  const ts = Date.now();
  const rand = randomBytes(3).toString('hex');
  return `ag-${ts}-${rand}`;
}

const groups = [
  { name: 'Mestre', folder: 'mestre' },
  { name: 'Zoe', folder: 'zoe' },
  { name: 'Rafael', folder: 'rafael' },
];

for (const g of groups) {
  const existing = db.prepare('SELECT id FROM agent_groups WHERE folder = ?').get(g.folder);
  if (existing) {
    console.log(`Group "${g.folder}" already exists (id: ${existing.id}), skipping.`);
    continue;
  }

  const id = makeId();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO agent_groups (id, name, folder, agent_provider, created_at)
     VALUES (@id, @name, @folder, @agent_provider, @created_at)`,
  ).run({ id, name: g.name, folder: g.folder, agent_provider: null, created_at: now });

  // groups/<folder>/
  const groupDir = join(GROUPS_DIR, g.folder);
  mkdirSync(groupDir, { recursive: true });

  // groups/<folder>/CLAUDE.local.md
  const claudeLocal = join(groupDir, 'CLAUDE.local.md');
  if (!existsSync(claudeLocal)) writeFileSync(claudeLocal, '');

  // groups/<folder>/container.json
  const containerJson = join(groupDir, 'container.json');
  if (!existsSync(containerJson)) writeFileSync(containerJson, DEFAULT_CONTAINER_CONFIG);

  // data/v2-sessions/<id>/.claude-shared/
  const claudeShared = join(DATA_DIR, 'v2-sessions', id, '.claude-shared');
  mkdirSync(join(claudeShared, 'skills'), { recursive: true });

  const settingsFile = join(claudeShared, 'settings.json');
  if (!existsSync(settingsFile)) writeFileSync(settingsFile, DEFAULT_SETTINGS);

  console.log(`Created group "${g.folder}" (id: ${id})`);
}

db.close();
console.log('Done.');

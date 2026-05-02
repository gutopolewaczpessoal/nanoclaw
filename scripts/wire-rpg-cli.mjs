/**
 * Wire Zoe and Rafael to dedicated CLI messaging groups so they can be
 * tested individually via the cli.sock protocol:
 *   {"text":"...", "to":{"channelType":"cli","platformId":"zoe","threadId":null}}
 *   {"text":"...", "to":{"channelType":"cli","platformId":"rafael","threadId":null}}
 */
import Database from 'better-sqlite3';
import { randomBytes } from 'crypto';
import { join } from 'path';

const PROJECT_ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const DB_PATH = join(PROJECT_ROOT, 'data', 'v2.db');

const db = new Database(DB_PATH);

function makeId(prefix) {
  const ts = Date.now();
  const rand = randomBytes(3).toString('hex');
  return `${prefix}-${ts}-${rand}`;
}

const now = new Date().toISOString();

const chars = [
  { platformId: 'zoe',    folder: 'zoe' },
  { platformId: 'rafael', folder: 'rafael' },
];

for (const c of chars) {
  const ag = db.prepare('SELECT id FROM agent_groups WHERE folder = ?').get(c.folder);
  if (!ag) {
    console.error(`Agent group "${c.folder}" not found — run create-rpg-groups.mjs first`);
    process.exit(1);
  }

  // Check if messaging group already exists
  let mg = db.prepare('SELECT id FROM messaging_groups WHERE channel_type = ? AND platform_id = ?')
    .get('cli', c.platformId);

  if (!mg) {
    const mgId = makeId('mg');
    db.prepare(`
      INSERT INTO messaging_groups (id, channel_type, platform_id, name, is_group, unknown_sender_policy, created_at)
      VALUES (?, 'cli', ?, ?, 0, 'public', ?)
    `).run(mgId, c.platformId, `CLI ${c.platformId}`, now);
    mg = { id: mgId };
    console.log(`Created messaging group cli:${c.platformId} (${mgId})`);
  } else {
    console.log(`Messaging group cli:${c.platformId} already exists (${mg.id})`);
  }

  // Check if wiring exists
  const link = db.prepare('SELECT id FROM messaging_group_agents WHERE messaging_group_id = ? AND agent_group_id = ?')
    .get(mg.id, ag.id);

  if (!link) {
    const mgaId = makeId('mga');
    db.prepare(`
      INSERT INTO messaging_group_agents
        (id, messaging_group_id, agent_group_id, engage_mode, engage_pattern, sender_scope,
         ignored_message_policy, session_mode, priority, created_at)
      VALUES (?, ?, ?, 'pattern', '.', 'all', 'drop', 'shared', 0, ?)
    `).run(mgaId, mg.id, ag.id, now);
    console.log(`Wired cli:${c.platformId} -> ${c.folder} (${ag.id})`);
  } else {
    console.log(`Wiring already exists: ${link.id}`);
  }
}

db.close();
console.log('Done.');

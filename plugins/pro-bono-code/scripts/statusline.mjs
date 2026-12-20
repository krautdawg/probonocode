#!/usr/bin/env node
// Claude Code status line wrapper: caches rate_limits.seven_day locally, then runs the donor's own status line.
// Installed by the setup skill as ~/.probonocode/statusline.mjs (a stable path outside the plugin cache).
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const dir = process.env.PROBONO_HOME || join(homedir(), '.probonocode');
let raw = '';
try { raw = readFileSync(0, 'utf8'); } catch {}
let input = {};
try { input = JSON.parse(raw); } catch {}
const w = input?.rate_limits?.seven_day;
if (w && w.used_percentage !== undefined && w.resets_at) {
  const t = w.resets_at;
  const resets_at = new Date(typeof t === 'number' && t < 1e12 ? t * 1000 : t).toISOString();
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(join(dir, 'usage-claude.json'), JSON.stringify({ used: Number(w.used_percentage), resets_at, captured: new Date().toISOString() }) + '\n', { mode: 0o600 });
  } catch {}
}
let config = {};
try { config = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')); } catch {}
if (config.previous_statusline) {
  const r = spawnSync('sh', ['-c', config.previous_statusline], { input: raw, encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
} else if (w) {
  process.stdout.write(`${Math.round(100 - w.used_percentage)}% of week left`);
}

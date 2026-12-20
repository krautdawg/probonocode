import { readFile, writeFile, mkdir, readdir, stat, open } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const DIR = process.env.PROBONO_HOME || join(homedir(), '.probonocode');
const STALE_MS = 6 * 3600e3; // Claude's status line refreshes constantly
const CODEX_STALE_MS = 72 * 3600e3; // Codex logs only update while Codex runs; the weekly reset bounds it anyway

export async function readJson(name, fallback) {
  try { return JSON.parse(await readFile(join(DIR, name), 'utf8')); } catch { return fallback; }
}
export async function writeJson(name, value) {
  await mkdir(DIR, { recursive: true, mode: 0o700 });
  await writeFile(join(DIR, name), JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
}

const iso = (t) => new Date(typeof t === 'number' && t < 1e12 ? t * 1000 : t).toISOString();

// Claude Code: written by the status line wrapper from rate_limits.seven_day.
export async function claudeUsage(now = Date.now()) {
  const u = await readJson('usage-claude.json', null);
  if (!u || now - Date.parse(u.captured) > STALE_MS) return null;
  return { host: 'claude-code', remaining: Math.max(0, 100 - u.used), resets_at: u.resets_at, captured: u.captured };
}

export function usageFromStatusline(input, now = Date.now()) {
  const w = input?.rate_limits?.seven_day;
  if (!w || w.used_percentage === undefined || !w.resets_at) return null;
  return { used: Number(w.used_percentage), resets_at: iso(w.resets_at), captured: new Date(now).toISOString() };
}

// Codex: newest rate_limits record with a weekly window in the session logs.
export function weeklyFromCodexLine(line) {
  const i = line.indexOf('"rate_limits"');
  if (i < 0) return null;
  try {
    const rl = JSON.parse(line)?.payload?.rate_limits ?? findKey(JSON.parse(line), 'rate_limits');
    const w = [rl?.secondary, rl?.primary].find((x) => x && x.window_minutes === 10080);
    return w ? { used: Number(w.used_percent), resets_at: iso(w.resets_at) } : null;
  } catch { return null; }
}
function findKey(o, k) {
  if (!o || typeof o !== 'object') return undefined;
  if (k in o) return o[k];
  for (const v of Object.values(o)) { const r = findKey(v, k); if (r !== undefined) return r; }
}

export async function codexUsage(now = Date.now(), root = process.env.PROBONO_CODEX_SESSIONS || join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions')) {
  const files = [];
  async function walk(d, depth) {
    let ents; try { ents = await readdir(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents.sort((a, b) => b.name.localeCompare(a.name)).slice(0, 40)) {
      const p = join(d, e.name);
      if (e.isDirectory() && depth < 3) await walk(p, depth + 1);
      else if (e.name.endsWith('.jsonl')) files.push(p);
      if (files.length >= 30) return;
    }
  }
  await walk(root, 0);
  const withTime = await Promise.all(files.map(async (f) => ({ f, t: (await stat(f)).mtimeMs })));
  for (const { f, t } of withTime.sort((a, b) => b.t - a.t).slice(0, 5)) {
    if (now - t > CODEX_STALE_MS) break;
    const fh = await open(f, 'r');
    const size = (await fh.stat()).size, len = Math.min(size, 2_000_000);
    const buf = Buffer.alloc(len);
    await fh.read(buf, 0, len, size - len); await fh.close();
    const lines = buf.toString('utf8').split('\n').reverse();
    for (const line of lines) {
      const w = weeklyFromCodexLine(line);
      if (w && Date.parse(w.resets_at) <= now) return null; // that week is over
      if (w) return { host: 'codex', remaining: Math.max(0, 100 - w.used), resets_at: w.resets_at, captured: new Date(t).toISOString() };
    }
  }
  return null;
}

export async function usage(host, now) {
  return host === 'codex' ? codexUsage(now) : claudeUsage(now);
}

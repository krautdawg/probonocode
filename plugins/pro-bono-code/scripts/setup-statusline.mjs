#!/usr/bin/env node
// Wires the status line wrapper into ~/.claude/settings.json and keeps the donor's existing status line.
// Usage: node setup-statusline.mjs [--undo]
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.env.PROBONO_HOME || join(homedir(), '.probonocode');
const settingsPath = process.env.CLAUDE_SETTINGS || join(homedir(), '.claude', 'settings.json');
const wrapper = join(dir, 'statusline.mjs');
const cmd = `node ${JSON.stringify(wrapper)}`;
const read = (p, f) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return f; } };
const settings = read(settingsPath, {});
const config = read(join(dir, 'config.json'), {});
mkdirSync(dir, { recursive: true, mode: 0o700 });

if (process.argv.includes('--undo')) {
  if (config.previous_statusline) settings.statusLine = { type: 'command', command: config.previous_statusline };
  else delete settings.statusLine;
  delete config.previous_statusline;
} else {
  copyFileSync(join(dirname(fileURLToPath(import.meta.url)), 'statusline.mjs'), wrapper);
  const current = settings.statusLine?.command;
  if (current && current !== cmd) config.previous_statusline = current;
  settings.statusLine = { ...(settings.statusLine || {}), type: 'command', command: cmd };
}
writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n');
writeFileSync(join(dir, 'config.json'), JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
console.log(process.argv.includes('--undo') ? 'Status line restored.' : `Status line now runs ${cmd}${config.previous_statusline ? ' and then your previous one' : ''}.`);

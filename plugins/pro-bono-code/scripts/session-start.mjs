#!/usr/bin/env node
// SessionStart hook for Claude Code and Codex. Prints context for the agent; never blocks the session.
import { usage, readJson, writeJson } from '../server/lib/local.mjs';
import { decide, contextText } from '../server/lib/prompt.mjs';

const host = process.argv.includes('--host=codex') ? 'codex' : 'claude-code';
try {
  const [u, state, config] = await Promise.all([usage(host), readJson('state.json', {}), readJson('config.json', {})]);
  if (config.paused_until && Date.parse(config.paused_until) > Date.now()) process.exit(0);
  const d = decide({ usage: u, state, config });
  if (d.action === 'none') process.exit(0);
  if (d.action === 'ask') {
    // Record the ask itself, so a second session in this cycle stays quiet even if nobody answers.
    state.answers = { ...(state.answers || {}), [d.cycle]: 'asked' };
    await writeJson('state.json', state);
  }
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: contextText(d, host) } }));
} catch {
  process.exit(0); // a broken hook must never break the donor's session
}

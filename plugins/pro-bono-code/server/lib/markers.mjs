// Machine block inside a normal GitHub comment: <!-- probono {"type":"lease",...} -->
const RE = /<!--\s*probono\s+(\{[\s\S]*?\})\s*-->/;

export function parseMarker(body) {
  const m = RE.exec(body || '');
  if (!m) return null;
  try { const v = JSON.parse(m[1]); return v && typeof v.type === 'string' ? v : null; } catch { return null; }
}

export function withMarker(text, marker) {
  // "--" would end the HTML comment early, so it is escaped inside the JSON.
  return `${text}\n\n<!-- probono ${JSON.stringify({ v: 1, ...marker }).replace(/--/g, '-\\u002d')} -->`;
}

export const CHECKPOINT_FIELDS = ['done', 'next', 'tests', 'questions', 'branch_repo', 'branch', 'sha', 'agent', 'model', 'tokens_estimate'];

export function missingCheckpointFields(cp = {}) {
  return CHECKPOINT_FIELDS.filter((f) => cp[f] === undefined || cp[f] === null || String(cp[f]).trim() === '');
}

export function testsPassing(tests) {
  const m = /^(\d+)\s*(?:\/|of)\s*(\d+)$/.exec(String(tests || '').trim());
  return m ? { pass: +m[1], total: +m[2] } : null;
}

export function checkpointText(n, cp) {
  return [
    `**Pro Bono Code checkpoint ${n}**`,
    '',
    `- done: ${cp.done}`,
    `- next: ${cp.next}`,
    `- acceptance tests passing: ${cp.tests}`,
    `- open questions: ${cp.questions}`,
    `- branch: \`${cp.branch_repo}:${cp.branch}\` at \`${String(cp.sha).slice(0, 12)}\``,
    `- agent: ${cp.agent}, ${cp.model}, about ${cp.tokens_estimate} tokens`,
  ].join('\n');
}

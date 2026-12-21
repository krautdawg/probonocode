// Reads the flat YAML subset used by .github/probonocode.yml: `key: value`, `key: [a, b]`, # comments.
export function parsePolicy(text) {
  const out = {};
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/\s+#.*$/, '').replace(/^#.*$/, '').trimEnd();
    const m = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1).split(',').map((s) => unquote(s.trim())).filter(Boolean);
    else if (/^-?\d+$/.test(v)) v = Number(v);
    else if (v === 'true' || v === 'false') v = v === 'true';
    else v = unquote(v);
    out[m[1]] = v;
  }
  return out;
}

const unquote = (s) => s.replace(/^(['"])(.*)\1$/, '$2');

export const REVIEW_PROVIDERS = ['any_other_donor', 'org_reviewer', 'codex_reviewer'];

export const DEFAULTS = { label: 'agent-ready', review: 'any_other_donor', max_open_prs: 2 };

export function validatePolicy(p) {
  const errors = [];
  // D2 (2026-12-21): the file is optional; installing the GitHub App is the opt-in, the file only changes defaults.
  if (!p) return { policy: { ...DEFAULTS }, errors: [] };
  if (p.max_open_prs !== undefined && (!Number.isInteger(p.max_open_prs) || p.max_open_prs < 1)) errors.push('max_open_prs must be a whole number of at least 1');
  if (p.review !== undefined && !REVIEW_PROVIDERS.includes(p.review)) errors.push(`review must be one of ${REVIEW_PROVIDERS.join(', ')}`);
  const policy = { ...DEFAULTS, ...p };
  return { policy, errors };
}

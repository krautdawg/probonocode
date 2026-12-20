import { execFileSync } from 'node:child_process';

let cached;
// The donor's own token. Pro Bono Code never stores or sends it anywhere but api.github.com.
export function token() {
  if (cached !== undefined) return cached;
  cached = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || null;
  if (!cached) {
    try { cached = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null; }
    catch { cached = null; }
  }
  return cached;
}

// The server swaps in GitHub App installation tokens; the plugin keeps the donor's token.
let provider = null;
export function useTokenProvider(fn) { provider = fn; }

export async function gh(path, { method = 'GET', body, accept } = {}) {
  const t = provider ? await provider(path) : token();
  const res = await fetch(path.startsWith('http') ? path : `https://api.github.com${path}`, {
    method,
    headers: {
      accept: accept || 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'pro-bono-code',
      ...(t ? { authorization: `Bearer ${t}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 404) return null;
  if (res.status === 204) return {};
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`GitHub ${method} ${path}: ${res.status} ${data.message || ''}`.trim());
    err.status = res.status;
    throw err;
  }
  return data;
}

// shortcut: stops after 5 pages (500 items); enough for a pilot repo, page further when orgs grow.
export async function ghAll(path) {
  const out = [];
  for (let page = 1; page <= 5; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const items = await gh(`${path}${sep}per_page=100&page=${page}`);
    if (!items) return out;
    out.push(...items);
    if (items.length < 100) break;
  }
  return out;
}

let me;
export async function viewer() {
  if (me === undefined) me = token() ? (await gh('/user'))?.login ?? null : null;
  return me;
}

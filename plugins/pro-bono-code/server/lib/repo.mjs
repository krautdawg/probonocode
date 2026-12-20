import { gh, ghAll } from './github.mjs';
import { parsePolicy, validatePolicy } from './policy.mjs';
import { issueState, jobKind, REVIEW_PCT } from './state.mjs';
import { parseMarker } from './markers.mjs';
import { readFile } from 'node:fs/promises';

export const REGISTRY_URL = 'https://raw.githubusercontent.com/krautdawg/probonocode/main/registry/orgs.json';

export async function loadRegistry() {
  const src = process.env.PROBONO_REGISTRY || REGISTRY_URL;
  let text;
  if (src.startsWith('http')) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`Could not read the Pro Bono Code registry (${res.status} at ${src}).`);
    text = await res.text();
  } else text = await readFile(src, 'utf8');
  const reg = JSON.parse(text);
  return reg.orgs || [];
}

export const API_URL = process.env.PROBONO_API ?? 'https://api.probonocode.org';

// Repo states from the Pro Bono Code server's webhook-fed cache; null means read GitHub directly.
export async function loadFromServer({ sandbox }) {
  if (!API_URL || process.env.PROBONO_REGISTRY) return null;
  try {
    const res = await fetch(`${API_URL}/v1/repos?sandbox=${sandbox ? 1 : 0}`, { signal: AbortSignal.timeout(5000) });
    const data = res.ok ? await res.json() : null;
    return data?.updated_at ? data.repos : null;
  } catch { return null; }
}

export function listedRepos(orgs, { sandbox = false } = {}) {
  return orgs.filter((o) => sandbox || !o.sandbox).flatMap((o) => o.repos.map((r) => ({ full: r.includes('/') ? r : `${o.github}/${r}`, org: o })));
}

async function policyFor(full) {
  const f = await gh(`/repos/${full}/contents/.github/probonocode.yml`);
  return validatePolicy(f ? parsePolicy(Buffer.from(f.content, 'base64').toString('utf8')) : null);
}

async function protection(full, branch) {
  const [b, rules] = await Promise.all([
    gh(`/repos/${full}/branches/${encodeURIComponent(branch)}`),
    gh(`/repos/${full}/rules/branches/${encodeURIComponent(branch)}`).catch(() => []),
  ]);
  const ruleTypes = (rules || []).map((r) => r.type);
  return { protected: Boolean(b?.protected) || ruleTypes.includes('pull_request'), requiresReview: ruleTypes.includes('pull_request') || Boolean(b?.protection?.enabled) };
}

const GREEN = new Set(['success', 'neutral', 'skipped']);

async function prFacts(full, number) {
  const pr = await gh(`/repos/${full}/pulls/${number}`);
  if (!pr) return null;
  const [checks, commits, reviews] = await Promise.all([
    gh(`/repos/${full}/commits/${pr.head.sha}/check-runs`),
    ghAll(`/repos/${full}/pulls/${number}/commits`),
    ghAll(`/repos/${full}/pulls/${number}/reviews`),
  ]);
  const runs = checks?.check_runs || [];
  const authors = [...new Set(commits.map((c) => c.author?.login).filter(Boolean))];
  const probonoReviews = reviews.map((r) => ({ ...parseMarker(r.body), user: r.user?.login, url: r.html_url, id: r.id })).filter((r) => r.type === 'review');
  const independent = probonoReviews.filter((r) => !authors.includes(r.user));
  return {
    number, url: pr.html_url, state: pr.state, merged: Boolean(pr.merged_at), draft: pr.draft, head: pr.head.ref, sha: pr.head.sha,
    ci: runs.length === 0 ? 'none' : runs.every((r) => r.status === 'completed' && GREEN.has(r.conclusion)) ? 'green' : runs.some((r) => r.status !== 'completed') ? 'pending' : 'red',
    authors, lastVerdict: independent.at(-1)?.verdict || null, independentReviews: independent.length,
  };
}

export async function loadRepo(full, { now = Date.now() } = {}) {
  const meta = await gh(`/repos/${full}`);
  if (!meta) return { full, error: 'repository not found or not readable with your GitHub token' };
  const { policy, errors } = await policyFor(full);
  const prot = await protection(full, meta.default_branch);
  const pulls = await ghAll(`/repos/${full}/pulls?state=open`);
  const openPbc = pulls.filter((p) => p.head.ref.startsWith('pbc/')).length;
  const raw = (await ghAll(`/repos/${full}/issues?state=open&labels=${encodeURIComponent(policy.label)}`)).filter((i) => !i.pull_request);
  const issues = [];
  for (const i of raw) {
    const s = issueState({ ...i, _repo: full }, await ghAll(`/repos/${full}/issues/${i.number}/comments`), { label: policy.label, now });
    s.kind = jobKind(s);
    if (s.kind === 'submitted' && s.submitted.pr) {
      s.pr = await prFacts(full, s.submitted.pr);
      if (!s.pr || s.pr.state !== 'open') s.kind = s.checkpoints.length ? 'continue' : 'build';
      else if (s.pr.lastVerdict === 'changes') s.kind = 'continue';
      else if (s.pr.ci === 'green' && s.pr.independentReviews === 0) s.kind = 'review';
      else s.kind = s.pr.independentReviews ? 'awaiting-merge' : 'awaiting-ci';
    }
    issues.push(s);
  }
  return {
    full, private: meta.private, description: meta.description, language: meta.language, url: meta.html_url, defaultBranch: meta.default_branch,
    policy, policyErrors: errors, ...prot, openPbc, atCap: openPbc >= (policy.max_open_prs || 0),
    paused: errors.length > 0 || !prot.protected,
    pauseReasons: [...errors, ...(prot.protected ? [] : [`default branch ${meta.default_branch} is not protected (add branch protection or a pull-request ruleset)`])],
    issues,
  };
}

export { REVIEW_PCT };

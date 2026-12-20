import { REVIEW_PCT } from './state.mjs';

// Jobs a donor could take now, from loaded repos. Pure, so tests and the site share it.
export function jobs(repos, { me = null } = {}) {
  const out = [];
  for (const r of repos) {
    if (r.error || r.paused) continue;
    for (const s of r.issues) {
      if (s.kind === 'review') {
        if (r.policy.review !== 'any_other_donor') continue;
        if (me && s.pr?.authors.includes(me)) continue; // self-review never counts
        out.push({ kind: 'review', cost: REVIEW_PCT, repo: r.full, issue: s.number, pr: s.pr.number, title: s.title, url: s.pr.url, orgAtCap: r.atCap, created_at: s.created_at });
        continue;
      }
      if (s.kind !== 'build' && s.kind !== 'continue') continue;
      if (!s.agentReady || s.stalled || r.atCap) continue;
      if (s.holder && s.holder.user !== me) continue;
      out.push({ kind: s.kind, cost: s.cost, repo: r.full, issue: s.number, title: s.title, url: s.url, size: s.size, model: s.model, checkpoint: s.checkpoints.at(-1) || null, created_at: s.created_at });
    }
  }
  return out;
}

export function offers(all, { budget, kinds = ['build', 'continue', 'review'], limit = 3 } = {}) {
  const fit = all.filter((j) => kinds.includes(j.kind) && j.cost <= budget);
  const score = (j) =>
    (j.kind === 'review' && (budget < 10 || j.orgAtCap) ? 1000 : 0) +
    (j.kind === 'continue' ? 100 : 0) +
    Math.round((j.cost / budget) * 50) +
    Math.min(30, (Date.now() - Date.parse(j.created_at || Date.now())) / 864e5 / 3);
  return fit.sort((a, b) => score(b) - score(a)).slice(0, limit);
}

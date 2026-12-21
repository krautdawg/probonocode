import { parseMarker, testsPassing } from './markers.mjs';

export const SIZE_PCT = { S: 5, M: 15, L: 35 };
export const REVIEW_PCT = 5;
export const LEASE_MS = 2 * 60 * 60 * 1000;

const labelNames = (issue) => (issue.labels || []).map((l) => (typeof l === 'string' ? l : l.name));

// All markers on an issue, oldest first, each with its author and comment id.
export function markers(comments) {
  return comments
    .map((c) => ({ ...parseMarker(c.body), _id: c.id, _user: c.user?.login, _at: c.created_at, _url: c.html_url }))
    .filter((m) => m.type)
    .sort((a, b) => a._id - b._id);
}

export function leases(ms, now = Date.now()) {
  return ms.filter((m) => m.type === 'lease').map((l) => {
    const ended = ms.some((m) => m._id > l._id && m._user === l._user && (m.type === 'release' || m.type === 'submit'));
    const expires = Date.parse(l.expires);
    return { user: l._user, id: l._id, expires: l.expires, reset: l.reset, active: !ended && expires > now };
  });
}

export function holder(ms, now) {
  return leases(ms, now).filter((l) => l.active).sort((a, b) => a.id - b.id)[0] || null;
}

export function isStalled(checkpoints) {
  const last = checkpoints.slice(-3).map((c) => testsPassing(c.tests)?.pass);
  return last.length === 3 && last.every((n) => n !== undefined && n === last[0]);
}

export function issueState(issue, comments, { label = 'agent-ready', now = Date.now() } = {}) {
  const labels = labelNames(issue);
  const sizeLabel = labels.find((l) => /^size:[SML]$/i.test(l));
  const size = sizeLabel ? sizeLabel.slice(5).toUpperCase() : null;
  const model = labels.find((l) => l.startsWith('model:'))?.slice(6) || null;
  const reasons = [];
  if (!labels.includes(label)) reasons.push(`missing label ${label}`);
  if (!size) reasons.push('missing size label (size:S, size:M or size:L)');
  // D3 (2026-12-21): criteria are optional; without them the agent writes its own and posts them in checkpoint 1.
  const hasCriteria = /^#{1,6}\s*(acceptance criteria|akzeptanzkriterien|abnahmekriterien)/im.test(issue.body || '');

  const ms = markers(comments);
  const checkpoints = ms.filter((m) => m.type === 'checkpoint');
  const submits = ms.filter((m) => m.type === 'submit');
  const lastSubmit = submits.at(-1) || null;
  return {
    repo: issue._repo,
    number: issue.number,
    title: issue.title,
    body: issue.body || '',
    url: issue.html_url,
    created_at: issue.created_at,
    labels,
    size,
    cost: size ? SIZE_PCT[size] : null,
    model,
    agentReady: reasons.length === 0,
    hasCriteria,
    reasons,
    holder: holder(ms, now),
    checkpoints: checkpoints.map((c) => ({ by: c._user, at: c._at, url: c._url, done: c.done, next: c.next, tests: c.tests, questions: c.questions, branch_repo: c.branch_repo, branch: c.branch, sha: c.sha, agent: c.agent, model: c.model })),
    stalled: isStalled(checkpoints),
    submitted: lastSubmit ? { by: lastSubmit._user, pr: lastSubmit.pr, at: lastSubmit._at } : null,
  };
}

// Job type before PR facts are known; repo.mjs refines "review" once checks and reviews are read.
export function jobKind(s) {
  if (s.submitted) return 'submitted';
  return s.checkpoints.length ? 'continue' : 'build';
}

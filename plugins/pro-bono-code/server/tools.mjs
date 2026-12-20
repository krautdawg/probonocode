import { gh, viewer } from './lib/github.mjs';
import { loadRegistry, listedRepos, loadRepo, loadFromServer } from './lib/repo.mjs';
import { jobs, offers } from './lib/match.mjs';
import { withMarker, missingCheckpointFields, checkpointText, CHECKPOINT_FIELDS } from './lib/markers.mjs';
import { holder, markers, LEASE_MS } from './lib/state.mjs';
import { readJson, writeJson, usage } from './lib/local.mjs';
import { DEFAULTS } from './lib/prompt.mjs';

const HOST = process.env.PROBONO_HOST || (process.env.CODEX_HOME || process.env.CODEX_SANDBOX ? 'codex' : 'claude-code');
const str = (description) => ({ type: 'string', description });
const repoIssue = { repo: str('owner/name of a listed repository'), issue: { type: 'integer', description: 'issue number' } };
const cpProps = {
  done: str('what is done since the last checkpoint'), next: str('the next concrete step'), tests: str('acceptance tests passing, as "n/m"'),
  questions: str('open questions for staff, or "none"'), branch_repo: str('owner/name of the repo holding the branch (usually your fork)'),
  branch: str('branch name, pbc/<issue>-<slug>'), sha: str('commit SHA the next agent starts from'), agent: str('agent, e.g. Claude Code or Codex'),
  model: str('model name'), tokens_estimate: str('rough token count spent so far'),
};

async function listed(full, sandbox = true) {
  const orgs = await loadRegistry();
  return listedRepos(orgs, { sandbox }).find((r) => r.full.toLowerCase() === full.toLowerCase()) || null;
}

async function loadAll({ sandbox }) {
  const cached = await loadFromServer({ sandbox });
  if (cached) return cached;
  const orgs = await loadRegistry();
  const out = [];
  for (const r of listedRepos(orgs, { sandbox })) out.push({ ...(await loadRepo(r.full)), org: r.org.name, sandbox: Boolean(r.org.sandbox) });
  return out;
}

async function issueMarkers(repo, issue) {
  const comments = [];
  for (let page = 1; page <= 5; page++) {
    const c = await gh(`/repos/${repo}/issues/${issue}/comments?per_page=100&page=${page}`);
    comments.push(...(c || []));
    if (!c || c.length < 100) break;
  }
  return markers(comments);
}

async function needMe() {
  const me = await viewer();
  if (!me) throw new Error('No GitHub login found. Run `gh auth login` or set GITHUB_TOKEN, then try again.');
  return me;
}

async function resetIso() {
  const u = await usage(HOST);
  return u?.resets_at || new Date(Date.now() + 24 * 3600e3).toISOString();
}

export const tools = {
  status: {
    description: 'Show the donor\'s remaining weekly quota (if known), this cycle\'s answer, the active project and its lease. Reads local files and GitHub only.',
    annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: {} },
    async run() {
      const [u, state, config] = await Promise.all([usage(HOST), readJson('state.json', {}), readJson('config.json', {})]);
      const me = await viewer();
      let lease = null;
      if (state.active) lease = holder(await issueMarkers(state.active.repo, state.active.issue), Date.now());
      return { host: HOST, github_user: me, usage: u, reserve_percent: config.reserve_percent ?? DEFAULTS.reserve_percent, answers: state.answers || {}, active: state.active || null, lease };
    },
  },
  set_answer: {
    description: 'Record the donor\'s answer to this cycle\'s donation question (yes, no or later) so nobody asks again this cycle.',
    inputSchema: { type: 'object', properties: { answer: { type: 'string', enum: ['yes', 'no', 'later'] } }, required: ['answer'] },
    async run({ answer }) {
      const u = await usage(HOST);
      const cycle = (u?.resets_at || 'unknown').slice(0, 13);
      const state = await readJson('state.json', {});
      state.answers = { ...(state.answers || {}), [cycle]: answer };
      await writeJson('state.json', state);
      return { cycle, answer };
    },
  },
  projects: {
    description: 'List every listed organisation repository with its open agent-ready issues, leases, checkpoints and pause reasons.',
    annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: { sandbox: { type: 'boolean', description: 'include sandbox (test) repositories' } } },
    async run({ sandbox = false }) {
      return (await loadAll({ sandbox })).map((r) => ({
        repo: r.full, org: r.org, sandbox: r.sandbox, error: r.error, paused: r.paused, pause_reasons: r.pauseReasons, open_pbc_prs: r.openPbc, cap: r.policy?.max_open_prs,
        issues: (r.issues || []).map((s) => ({ issue: s.number, title: s.title, kind: s.kind, size: s.size, agent_ready: s.agentReady, reasons: s.reasons, holder: s.holder?.user || null, checkpoints: s.checkpoints.length, stalled: s.stalled })),
      }));
    },
  },
  offers: {
    description: 'Up to three jobs that fit the donor\'s budget: build, continue (resume from a checkpoint) or review. Budget is a percentage of the weekly limit.',
    annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: {
      budget_percent: { type: 'number', description: 'share of the weekly limit to give; default: remaining minus reserve' },
      kinds: { type: 'array', items: { type: 'string', enum: ['build', 'continue', 'review'] } },
      sandbox: { type: 'boolean', description: 'include sandbox (test) repositories' },
    } },
    async run({ budget_percent, kinds, sandbox = false }) {
      const u = await usage(HOST);
      const config = await readJson('config.json', {});
      const budget = budget_percent ?? (u ? u.remaining - (config.reserve_percent ?? DEFAULTS.reserve_percent) : 100);
      const me = await viewer();
      const list = offers(jobs(await loadAll({ sandbox }), { me }), { budget, kinds });
      return { budget_percent: budget, offers: list, note: list.length ? undefined : 'Nothing fits this budget right now. Do not ask again this cycle unless the donor asks.' };
    },
  },
  claim: {
    description: 'Claim an issue: posts a lease comment from the donor\'s GitHub account, valid 2 h per heartbeat and never past the weekly reset. Only after the donor confirmed this project.',
    inputSchema: { type: 'object', properties: repoIssue, required: ['repo', 'issue'] },
    async run({ repo, issue }) {
      const me = await needMe();
      if (!(await listed(repo))) throw new Error(`${repo} is not in the Pro Bono Code registry.`);
      const before = holder(await issueMarkers(repo, issue), Date.now());
      if (before && before.user !== me) return { claimed: false, reason: `leased by ${before.user} until ${before.expires}` };
      const reset = await resetIso();
      const expires = new Date(Math.min(Date.now() + LEASE_MS, Date.parse(reset))).toISOString();
      const c = await gh(`/repos/${repo}/issues/${issue}/comments`, { method: 'POST', body: { body: withMarker(`Pro Bono Code: @${me} is working on this with leftover AI quota. Lease until ${expires.slice(0, 16).replace('T', ' ')} UTC, renewed while work continues.`, { type: 'lease', expires, reset }) } });
      const won = holder(await issueMarkers(repo, issue), Date.now());
      if (won && won.id !== c.id && won.user !== me) {
        await gh(`/repos/${repo}/issues/comments/${c.id}`, { method: 'DELETE' });
        return { claimed: false, reason: `taken by ${won.user} a moment earlier` };
      }
      const u = await usage(HOST);
      const state = await readJson('state.json', {});
      state.active = { repo, issue, cycle: (u?.resets_at || reset).slice(0, 13), comment: c.id, since: new Date().toISOString() };
      await writeJson('state.json', state);
      return { claimed: true, lease_comment: c.html_url, expires, reset, next: 'Fork, branch pbc/<issue>-<slug> (or fetch the latest checkpoint branch), open a draft PR at the first push, heartbeat every 30 min, checkpoint per acceptance criterion.' };
    },
  },
  heartbeat: {
    description: 'Renew the donor\'s lease on an issue for another 2 h (capped at the weekly reset).',
    inputSchema: { type: 'object', properties: repoIssue, required: ['repo', 'issue'] },
    async run({ repo, issue }) {
      const me = await needMe();
      if ((await gh(`/repos/${repo}/issues/${issue}`))?.state === 'closed') return { renewed: false, reason: 'the issue was closed, so the lease has ended. Stop work here and pick another offer.' };
      const ms = await issueMarkers(repo, issue);
      const mine = ms.filter((m) => m.type === 'lease' && m._user === me).at(-1);
      const h = holder(ms, Date.now());
      if (!mine || !h || h.user !== me) return { renewed: false, reason: h ? `leased by ${h.user}` : 'your lease has expired; claim again' };
      const expires = new Date(Math.min(Date.now() + LEASE_MS, Date.parse(mine.reset))).toISOString();
      const c = await gh(`/repos/${repo}/issues/comments/${mine._id}`);
      await gh(`/repos/${repo}/issues/comments/${mine._id}`, { method: 'PATCH', body: { body: withMarker(c.body.replace(/Lease until [^,]+ UTC/, `Lease until ${expires.slice(0, 16).replace('T', ' ')} UTC`).replace(/\n\n<!--[\s\S]*$/, ''), { type: 'lease', expires, reset: mine.reset }) } });
      return { renewed: true, expires };
    },
  },
  checkpoint: {
    description: 'Post a structured checkpoint on the issue so the next agent can resume. All fields are required.',
    inputSchema: { type: 'object', properties: { ...repoIssue, ...cpProps }, required: ['repo', 'issue', ...CHECKPOINT_FIELDS] },
    async run(a) {
      const me = await needMe();
      const missing = missingCheckpointFields(a);
      if (missing.length) throw new Error(`Checkpoint incomplete, missing: ${missing.join(', ')}`);
      const n = (await issueMarkers(a.repo, a.issue)).filter((m) => m.type === 'checkpoint').length + 1;
      const cp = Object.fromEntries(CHECKPOINT_FIELDS.map((f) => [f, a[f]]));
      const c = await gh(`/repos/${a.repo}/issues/${a.issue}/comments`, { method: 'POST', body: { body: withMarker(checkpointText(n, cp), { type: 'checkpoint', ...cp }) } });
      return { posted: true, checkpoint: n, url: c.html_url, by: me };
    },
  },
  release: {
    description: 'Hand the issue back. If code was pushed (branch given), all checkpoint fields are required and posted first.',
    inputSchema: { type: 'object', properties: { ...repoIssue, ...cpProps, reason: str('why the lease ends, e.g. quota nearly used') }, required: ['repo', 'issue'] },
    async run(a) {
      const me = await needMe();
      if (a.branch) {
        const missing = missingCheckpointFields(a);
        if (missing.length) throw new Error(`Code was pushed, so a full checkpoint is needed. Missing: ${missing.join(', ')}`);
        await tools.checkpoint.run(a);
      }
      const c = await gh(`/repos/${a.repo}/issues/${a.issue}/comments`, { method: 'POST', body: { body: withMarker(`Pro Bono Code: @${me} released this issue${a.reason ? ` (${a.reason})` : ''}. The next donor continues from the latest checkpoint.`, { type: 'release' }) } });
      const state = await readJson('state.json', {});
      if (state.active?.repo === a.repo && state.active?.issue === a.issue) { delete state.active; await writeJson('state.json', state); }
      return { released: true, url: c.html_url };
    },
  },
  submit: {
    description: 'Mark the work ready for review: names the open pull request (head branch pbc/...) on the issue. Ends the lease.',
    inputSchema: { type: 'object', properties: { ...repoIssue, pr: { type: 'integer', description: 'pull request number in the organisation repository' } }, required: ['repo', 'issue', 'pr'] },
    async run({ repo, issue, pr }) {
      const me = await needMe();
      const p = await gh(`/repos/${repo}/pulls/${pr}`);
      if (!p || p.state !== 'open') throw new Error(`PR #${pr} is not open in ${repo}.`);
      if (!p.head.ref.startsWith('pbc/')) throw new Error(`PR #${pr} must come from a branch named pbc/<issue>-<slug>.`);
      const c = await gh(`/repos/${repo}/issues/${issue}/comments`, { method: 'POST', body: { body: withMarker(`Pro Bono Code: @${me} submitted #${pr} for review. Next: CI, an independent AI review, then a person on the team decides.`, { type: 'submit', pr }) } });
      const state = await readJson('state.json', {});
      if (state.active?.repo === repo && state.active?.issue === issue) { delete state.active; await writeJson('state.json', state); }
      return { submitted: true, url: c.html_url };
    },
  },
  review: {
    description: 'Post an independent AI review on a submitted Pro Bono Code PR. Refused if the donor committed to the PR (self-review never counts).',
    inputSchema: { type: 'object', properties: {
      repo: str('owner/name'), pr: { type: 'integer' }, verdict: { type: 'string', enum: ['approve', 'changes'] }, summary: str('two or three sentences'),
      findings: { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, line: { type: 'integer' }, note: { type: 'string' } }, required: ['path', 'note'] } },
      agent: str('agent'), model: str('model'),
    }, required: ['repo', 'pr', 'verdict', 'summary', 'agent', 'model'] },
    async run({ repo, pr, verdict, summary, findings = [], agent, model }) {
      const me = await needMe();
      if (!(await listed(repo))) throw new Error(`${repo} is not in the Pro Bono Code registry.`);
      const commits = await gh(`/repos/${repo}/pulls/${pr}/commits?per_page=100`);
      if ((commits || []).some((c) => c.author?.login === me)) throw new Error('You committed to this PR, so your review would not be independent.');
      const text = [`**Pro Bono Code review: ${verdict === 'approve' ? 'approve' : 'changes requested'}**`, '', summary, '',
        ...(findings.length ? ['Findings:', ...findings.map((f) => `- \`${f.path}${f.line ? `:${f.line}` : ''}\` ${f.note}`), ''] : []),
        `Reviewed by ${agent} (${model}) on behalf of @${me}. A person on the team still decides.`].join('\n');
      const r = await gh(`/repos/${repo}/pulls/${pr}/reviews`, { method: 'POST', body: { event: 'COMMENT', body: withMarker(text, { type: 'review', verdict, agent, model }) } });
      return { posted: true, url: r.html_url };
    },
  },
};

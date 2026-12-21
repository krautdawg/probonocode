import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMarker, withMarker, missingCheckpointFields, testsPassing } from '../plugins/pro-bono-code/server/lib/markers.mjs';
import { parsePolicy, validatePolicy } from '../plugins/pro-bono-code/server/lib/policy.mjs';
import { issueState, isStalled } from '../plugins/pro-bono-code/server/lib/state.mjs';
import { jobs, offers } from '../plugins/pro-bono-code/server/lib/match.mjs';
import { decide } from '../plugins/pro-bono-code/server/lib/prompt.mjs';
import { weeklyFromCodexLine, usageFromStatusline } from '../plugins/pro-bono-code/server/lib/local.mjs';

const NOW = Date.parse('2026-12-20T12:00:00Z');
const iso = (h) => new Date(NOW + h * 3600e3).toISOString();
const c = (id, user, marker, text = 'x') => ({ id, user: { login: user }, body: withMarker(text, marker), created_at: iso(-1) });
const issue = { number: 7, title: 'T', labels: [{ name: 'agent-ready' }, { name: 'size:M' }], body: '## Goal\nx\n## Acceptance criteria\n- a', html_url: 'u', created_at: iso(-240) };

test('marker round trip survives "--" in text', () => {
  const body = withMarker('hi', { type: 'checkpoint', done: 'a -- b' });
  assert.equal(parseMarker(body).done, 'a -- b');
  assert.ok(!body.slice(body.indexOf('<!--') + 4, body.lastIndexOf('-->')).includes('--'));
  assert.equal(parseMarker('no marker'), null);
  assert.equal(parseMarker('<!-- probono {bad json} -->'), null);
});

test('checkpoint fields and test counts', () => {
  assert.deepEqual(missingCheckpointFields({ done: 'x' }).slice(0, 2), ['next', 'tests']);
  assert.deepEqual(testsPassing('3/5'), { pass: 3, total: 5 });
  assert.deepEqual(testsPassing('3 of 5'), { pass: 3, total: 5 });
  assert.equal(testsPassing('most'), null);
});

test('policy parsing and validation', () => {
  const p = parsePolicy('# c\nmax_open_prs: 3   # cap\nlabels: [agent-ready, "x"]\nreview: org_reviewer\nmerge: people_only\n');
  assert.equal(p.max_open_prs, 3);
  assert.deepEqual(p.labels, ['agent-ready', 'x']);
  assert.deepEqual(validatePolicy(p).errors, []);
  assert.equal(validatePolicy(p).policy.label, 'agent-ready');
  assert.deepEqual(validatePolicy(null), { policy: { label: 'agent-ready', review: 'any_other_donor', max_open_prs: 2 }, errors: [] });
  assert.deepEqual(validatePolicy({}).errors, []);
  assert.match(validatePolicy({ max_open_prs: 0 }).errors[0], /max_open_prs/);
  assert.match(validatePolicy({ max_open_prs: 2, review: 'robot' }).errors[0], /review/);
});

test('agent-ready check names each gap', () => {
  const s = issueState({ ...issue, labels: [{ name: 'agent-ready' }], body: 'no criteria' }, [], { now: NOW });
  assert.equal(s.agentReady, false);
  assert.equal(s.reasons.length, 1); // size only: criteria are optional (D3)
  assert.equal(s.hasCriteria, false);
  assert.equal(issueState(issue, [], { now: NOW }).agentReady, true);
  assert.equal(issueState({ ...issue, body: '### Akzeptanzkriterien\n- x' }, [], { now: NOW }).hasCriteria, true);
});

test('lease: earliest active wins, expiry and release end it', () => {
  const lease = (h) => ({ type: 'lease', expires: iso(h), reset: iso(20) });
  let s = issueState(issue, [c(2, 'bea', lease(2)), c(1, 'ana', lease(2))], { now: NOW });
  assert.equal(s.holder.user, 'ana');
  s = issueState(issue, [c(1, 'ana', lease(-0.1)), c(2, 'bea', lease(2))], { now: NOW });
  assert.equal(s.holder.user, 'bea', 'expired lease does not hold');
  s = issueState(issue, [c(1, 'ana', lease(2)), c(3, 'ana', { type: 'release' })], { now: NOW });
  assert.equal(s.holder, null);
  s = issueState(issue, [c(1, 'ana', lease(2)), c(3, 'mallory', { type: 'release' })], { now: NOW });
  assert.equal(s.holder.user, 'ana', 'only the holder can release');
});

test('stall after three checkpoints without progress', () => {
  assert.equal(isStalled([{ tests: '2/5' }, { tests: '2/5' }, { tests: '2/5' }]), true);
  assert.equal(isStalled([{ tests: '2/5' }, { tests: '3/5' }, { tests: '3/5' }]), false);
  assert.equal(isStalled([{ tests: '2/5' }, { tests: '2/5' }]), false);
});

test('matcher: cap, holder, self-review, budget, ranking', () => {
  const base = { error: null, paused: false, atCap: false, policy: { review: 'any_other_donor' }, full: 'o/r' };
  const s = (n, extra) => ({ ...issueState({ ...issue, number: n }, [], { now: NOW }), kind: 'build', ...extra });
  const repos = [
    { ...base, issues: [s(1), s(2, { kind: 'continue', checkpoints: [{ tests: '1/3' }] }), s(3, { holder: { user: 'bea' } }), s(4, { size: 'L', cost: 35 })] },
    { ...base, full: 'o/capped', atCap: true, issues: [s(5), s(6, { kind: 'review', pr: { number: 9, authors: ['ana'], url: 'p' } })] },
  ];
  const all = jobs(repos, { me: 'ana' });
  assert.deepEqual(all.map((j) => j.issue).sort(), [1, 2, 4], 'held, capped and self-authored jobs are out');
  const forBea = jobs(repos, { me: 'bea' });
  assert.ok(forBea.some((j) => j.kind === 'review'));
  assert.equal(offers(forBea, { budget: 8 })[0].kind, 'review', 'small remainders get reviews first');
  const o = offers(all, { budget: 20 });
  assert.equal(o[0].issue, 2, 'resumable work ranks first');
  assert.ok(o.every((j) => j.cost <= 20));
  assert.ok(offers(all, { budget: 100 }).length <= 3);
});

test('prompt: window, floor, once per cycle, active project', () => {
  const usage = { remaining: 35, resets_at: iso(20) };
  assert.equal(decide({ usage, now: NOW }).action, 'ask');
  assert.equal(decide({ usage: { ...usage, resets_at: iso(30) }, now: NOW }).action, 'none');
  assert.equal(decide({ usage: { ...usage, remaining: 12 }, now: NOW }).action, 'none');
  const cycle = usage.resets_at.slice(0, 13);
  assert.equal(decide({ usage, state: { answers: { [cycle]: 'asked' } }, now: NOW }).action, 'none');
  assert.equal(decide({ usage, state: { active: { cycle, repo: 'o/r', issue: 1 } }, now: NOW }).action, 'continue');
  assert.equal(decide({ usage, state: { active: { cycle: 'old', repo: 'o/r', issue: 1 } }, now: NOW }).action, 'ask');
  assert.equal(decide({ usage: null }).action, 'none');
});

test('quota readers: Codex log line and Claude status line', () => {
  const line = JSON.stringify({ type: 'event_msg', payload: { type: 'token_count', rate_limits: { limit_id: 'codex', primary: { used_percent: 99, window_minutes: 300, resets_at: 1796774730 }, secondary: { used_percent: 35, window_minutes: 10080, resets_at: 1797270390 } } } });
  assert.deepEqual(weeklyFromCodexLine(line), { used: 35, resets_at: new Date(1797270390e3).toISOString() });
  assert.equal(weeklyFromCodexLine('{"rate_limits":{"primary":null,"secondary":null}}'), null);
  assert.equal(weeklyFromCodexLine('not json "rate_limits"'), null);
  const u = usageFromStatusline({ rate_limits: { seven_day: { used_percentage: 64, resets_at: 1797270390 } } }, NOW);
  assert.equal(u.used, 64);
  assert.equal(usageFromStatusline({}), null);
});

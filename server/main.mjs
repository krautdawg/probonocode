// Pro Bono Code server: GitHub App webhooks keep a shared cache of every listed repository,
// and the server posts lease notices, stall labels and setup problems back to GitHub.
import http from 'node:http';
import { createApp, verifySignature } from './app.mjs';
import { gh, ghAll, useTokenProvider } from '../plugins/pro-bono-code/server/lib/github.mjs';
import { loadRegistry, listedRepos, loadRepo } from '../plugins/pro-bono-code/server/lib/repo.mjs';
import { markers, holder } from '../plugins/pro-bono-code/server/lib/state.mjs';
import { withMarker } from '../plugins/pro-bono-code/server/lib/markers.mjs';

const { PORT = 3000, GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY, GITHUB_WEBHOOK_SECRET, SWEEP_MINUTES = 10 } = process.env;
const STALL_LABEL = 'pbc:stalled';
const SETUP_TITLE = 'Pro Bono Code: setup needs attention';

const pem = GITHUB_APP_PRIVATE_KEY?.includes('BEGIN') ? GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, '\n') : Buffer.from(GITHUB_APP_PRIVATE_KEY || '', 'base64').toString('utf8');
const app = GITHUB_APP_ID ? createApp({ appId: GITHUB_APP_ID, pem }) : null;
if (app) useTokenProvider(app.tokenFor);

const cache = new Map(); // full name (lower case) -> repo state
let listed = [];
let updatedAt = null;
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function refresh(entry) {
  const state = { ...(await loadRepo(entry.full)), org: entry.org.name, sandbox: Boolean(entry.org.sandbox) };
  cache.set(entry.full.toLowerCase(), state);
  updatedAt = new Date().toISOString();
  if (app?.installedOn(entry.full.split('/')[0]) && !state.error) await upkeep(state).catch((e) => log('upkeep', entry.full, e.message));
}

// Writes only where the organisation installed the App: stall label on and off, one setup issue while the policy is broken.
async function upkeep(r) {
  for (const s of r.issues) {
    const has = s.labels.includes(STALL_LABEL);
    if (s.stalled && !has) await gh(`/repos/${r.full}/issues/${s.number}/labels`, { method: 'POST', body: { labels: [STALL_LABEL] } });
    if (!s.stalled && has) await gh(`/repos/${r.full}/issues/${s.number}/labels/${encodeURIComponent(STALL_LABEL)}`, { method: 'DELETE' });
  }
  const mine = (await ghAll(`/repos/${r.full}/issues?state=open`)).filter((i) => i.title === SETUP_TITLE && i.user?.login === app.botLogin());
  const problems = r.pauseReasons || [];
  if (problems.length && !mine.length) {
    await gh(`/repos/${r.full}/issues`, { method: 'POST', body: { title: SETUP_TITLE, body: `Donors' agents can't pick up issues here until this is fixed:\n\n${problems.map((p) => `- ${p}`).join('\n')}\n\nGuide: https://github.com/krautdawg/probonocode/blob/main/registry/README.md. This issue closes itself once the setup is complete.` } });
  }
  if (!problems.length) for (const i of mine) {
    await gh(`/repos/${r.full}/issues/${i.number}/comments`, { method: 'POST', body: { body: 'Setup is complete. Closing.' } });
    await gh(`/repos/${r.full}/issues/${i.number}`, { method: 'PATCH', body: { state: 'closed' } });
  }
}

async function refreshAll() {
  try {
    if (app) await app.refreshInstallations();
    listed = listedRepos(await loadRegistry(), { sandbox: true });
    const keep = new Set(listed.map((e) => e.full.toLowerCase()));
    for (const k of cache.keys()) if (!keep.has(k)) cache.delete(k);
    for (const e of listed) await refresh(e).catch((err) => log('refresh', e.full, err.message));
    log('sweep', listed.length, 'repos');
  } catch (e) { log('sweep failed', e.message); }
}

const timers = new Map();
function refreshSoon(full) {
  const entry = listed.find((e) => e.full.toLowerCase() === full.toLowerCase());
  if (!entry) return false;
  clearTimeout(timers.get(entry.full));
  timers.set(entry.full, setTimeout(() => { timers.delete(entry.full); refresh(entry).catch((e) => log('refresh', entry.full, e.message)); }, 3000));
  return true;
}

// A closed issue ends any active lease; tell the donor once, so their agent stops.
async function onIssueClosed(full, issue) {
  const comments = await ghAll(`/repos/${full}/issues/${issue.number}/comments`);
  const ms = markers(comments);
  const h = holder(ms, Date.now());
  if (!h || ms.some((m) => m.type === 'notice' && m.lease === h.id)) return;
  await gh(`/repos/${full}/issues/${issue.number}/comments`, { method: 'POST', body: { body: withMarker(`Pro Bono Code: this issue was closed, so @${h.user}'s lease has ended. Please stop work here; thank you for the time you gave.`, { type: 'notice', reason: 'closed', lease: h.id }) } });
}

export async function handleWebhook(event, payload) {
  if (event === 'installation' || event === 'installation_repositories') { setTimeout(refreshAll, 2000); return 'sweep'; }
  const full = payload.repository?.full_name;
  if (!full) return 'ignored';
  if (event === 'issues' && payload.action === 'closed' && listed.some((e) => e.full.toLowerCase() === full.toLowerCase())) await onIssueClosed(full, payload.issue);
  return refreshSoon(full) ? 'refresh' : 'not listed';
}

const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };

export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/healthz') return json(res, 200, { ok: true, app: Boolean(app), repos: cache.size, updated_at: updatedAt });
    if (req.method === 'GET' && url.pathname === '/v1/repos') {
      const sandbox = url.searchParams.get('sandbox') === '1';
      return json(res, 200, { updated_at: updatedAt, repos: [...cache.values()].filter((r) => sandbox || !r.sandbox) });
    }
    if (req.method === 'POST' && url.pathname === '/webhook') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks);
      if (!verifySignature(GITHUB_WEBHOOK_SECRET, raw, req.headers['x-hub-signature-256'])) return json(res, 401, { error: 'bad signature' });
      const result = await handleWebhook(req.headers['x-github-event'], JSON.parse(raw.toString('utf8')));
      return json(res, 200, { result });
    }
    if (req.method === 'GET' && url.pathname === '/') return json(res, 200, { name: 'Pro Bono Code', docs: 'https://github.com/krautdawg/probonocode', endpoints: ['/v1/repos', '/healthz', 'POST /webhook'] });
    json(res, 404, { error: 'not found' });
  } catch (e) {
    log('request failed', url.pathname, e.message);
    json(res, 500, { error: 'internal error' });
  }
});

if (import.meta.url === `file://${process.argv[1]}`) {
  server.listen(PORT, () => log(`listening on ${PORT}, app ${app ? 'on' : 'off'}`));
  refreshAll();
  setInterval(refreshAll, SWEEP_MINUTES * 60e3);
}

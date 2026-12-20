#!/usr/bin/env node
// Builds site/_data/data.json from the registry and GitHub. Run by CI hourly; GITHUB_TOKEN raises the rate limit.
import { writeFile, mkdir } from 'node:fs/promises';
import { listedRepos, loadRepo, loadRegistry } from '../plugins/pro-bono-code/server/lib/repo.mjs';
import { ghAll } from '../plugins/pro-bono-code/server/lib/github.mjs';
import { markers } from '../plugins/pro-bono-code/server/lib/state.mjs';

process.env.PROBONO_REGISTRY ||= new URL('../registry/orgs.json', import.meta.url).pathname;
const orgs = await loadRegistry();
const repos = [];
const merged = [];
const cycles = new Set();
for (const r of listedRepos(orgs, { sandbox: true })) {
  const repo = await loadRepo(r.full);
  repo.org = r.org.github; repo.orgName = r.org.name; repo.sandbox = Boolean(r.org.sandbox);
  repos.push(repo);
  if (repo.error) continue;
  for (const p of await ghAll(`/repos/${r.full}/pulls?state=closed`)) {
    if (p.merged_at && p.head.ref.startsWith('pbc/')) merged.push({ repo: r.full, org: r.org.name, sandbox: repo.sandbox, number: p.number, title: p.title, url: p.html_url, merged_at: p.merged_at, merged_by: p.merged_by?.login || null });
  }
  const closed = (await ghAll(`/repos/${r.full}/issues?state=closed&labels=${encodeURIComponent(repo.policy.label)}`)).filter((i) => !i.pull_request);
  const all = [...repo.issues.map((i) => i.number), ...closed.map((i) => i.number)];
  for (const n of all) {
    for (const m of markers(await ghAll(`/repos/${r.full}/issues/${n}/comments`))) if (m.type === 'lease') cycles.add(`${m._user}|${String(m.reset).slice(0, 10)}|${repo.sandbox}`);
  }
}
const real = (k) => !k.endsWith('|true');
// Objections (Art. 21 GDPR): drop hidden issues and replace hidden usernames before anything is written.
const hidden = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../registry/hidden.json', import.meta.url), 'utf8'));
const hideUser = (u) => (u && hidden.users.map((x) => x.toLowerCase()).includes(String(u).toLowerCase()) ? 'a donor' : u);
for (const r of repos) {
  if (!r.issues) continue;
  r.issues = r.issues.filter((i) => !hidden.issues.includes(`${r.full}#${i.number}`));
  for (const i of r.issues) {
    if (i.holder) i.holder.user = hideUser(i.holder.user);
    for (const c of i.checkpoints) c.by = hideUser(c.by);
    if (i.submitted) i.submitted.by = hideUser(i.submitted.by);
  }
}
for (const m of merged) m.merged_by = hideUser(m.merged_by);
await mkdir(new URL('../site/_data/', import.meta.url), { recursive: true });
await writeFile(new URL('../site/_data/data.json', import.meta.url), JSON.stringify({
  generated: new Date().toISOString(),
  orgs, repos, merged: merged.sort((a, b) => b.merged_at.localeCompare(a.merged_at)),
  stats: { cycles: [...cycles].filter(real).length, cycles_sandbox: [...cycles].length - [...cycles].filter(real).length, merged: merged.filter((m) => !m.sandbox).length, merged_sandbox: merged.filter((m) => m.sandbox).length, orgs: orgs.filter((o) => !o.sandbox).length },
}, null, 2));
console.log(`data: ${repos.length} repos, ${repos.reduce((n, r) => n + (r.issues?.length || 0), 0)} issues, ${merged.length} merged`);

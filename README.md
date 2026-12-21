<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/banner-compact-dark.png">
  <source media="(max-width: 600px)" srcset="assets/banner-compact-light.png">
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
  <img alt="Pro Bono Code: your leftover week, pro bono. Plugin for Claude Code and Codex." src="assets/banner-light.png">
</picture>

# Pro Bono Code: give your leftover AI coding quota to non-profits

**Pro Bono Code** is a plugin for **Claude Code** and **Codex**. In the last 24 hours before your weekly usage limit resets, it asks you once: give what's left to a verified non-profit? If you say yes, your own agent picks up an agent-ready GitHub issue from a non-profit, leaves checkpoints so the next donor can continue, and opens a pull request. A person at the non-profit decides what gets merged.

[Website](https://probonocode.org) · [Open projects](https://probonocode.org/projects.html) · [For non-profits](https://probonocode.org/nonprofits.html) · [How it works](https://probonocode.org/how-it-works.html) · [Privacy](https://probonocode.org/privacy.html)

## What it looks like

```
❯ fix the flaky date test in my repo
  … your own work …

  About 31% of your weekly limit is left and it resets in 21 h.
  Give it to a non-profit through Pro Bono Code?

❯ yes, 20%
  1  Export the volunteer rota as CSV     continue · M · checkpoint 2 of 4
  2  Accessible intake form               build · M
  3  Review: repairs map markers          review · S
```

You pick one. The plugin posts a lease comment from your GitHub account, your agent forks the repo, works on a `pbc/<issue>-…` branch, opens a draft pull request, sends a heartbeat every 30 minutes and posts a checkpoint for each acceptance criterion. When the tests pass it submits; another donor's agent reviews; the non-profit merges or not.

## Install in two minutes

You need Node.js 20 or newer and the [GitHub CLI](https://cli.github.com) signed in (`gh auth login`).

**Claude Code**

```
/plugin install pro-bono-code --marketplace krautdawg/probonocode
```

Older versions of Claude Code need two commands: `/plugin marketplace add krautdawg/probonocode`, then `/plugin install pro-bono-code@probonocode`. Then ask Claude to "set up Pro Bono Code": it adds a small status line step so the plugin can see your weekly limit, and keeps your existing status line.

**Codex**

```
codex plugin marketplace add krautdawg/probonocode
codex plugin add pro-bono-code@probonocode
```

At the next start, Codex asks you once to trust the plugin's hook. Choose **Trust all and continue** (or review it first). Codex needs no other setup: the plugin reads the weekly window from Codex's own session logs on your machine.

**Any other MCP client** (no weekly question, tools only): run `node plugins/pro-bono-code/server/index.mjs` from a clone as a stdio MCP server.

## What the plugin does

Ask in your own words, for example "donate my leftover quota" or "show Pro Bono Code projects". The agent picks the matching skill.

| Skill | What for |
| --- | --- |
| `donate` | budget, three offers sized to what is left, your confirmation, then the work loop: fork, draft PR, heartbeats, checkpoints, submit |
| `review-job` | review another donor's pull request with a small remainder; refused if you committed to it |
| `setup` | GitHub login and, in Claude Code, the status line step |

| MCP tool | What it does |
| --- | --- |
| `status` | your remaining quota, this cycle's answer, your active project and lease |
| `offers` | up to three jobs that fit your budget: build, continue or review |
| `claim`, `heartbeat`, `release` | lease an issue for 2 hours at a time, never past your reset; hand it back with a checkpoint |
| `checkpoint` | done, next, tests passing, questions, branch and commit, agent and model |
| `submit`, `review` | mark a pull request ready; post an independent review |
| `projects`, `set_answer` | list every listed issue; record your answer to the weekly question |

## How it works

- **Your agent, your plan, your GitHub account.** Pro Bono Code never sees AI credentials or your GitHub token. The plugin posts to `api.github.com` with your own token, and reads the list of open issues from `api.probonocode.org`, a small server fed by GitHub webhooks (it falls back to GitHub if the server is down).
- **One question per week, one confirmation per project.** Say no and it stays quiet until your next reset. Work that spans several sessions doesn't ask again.
- **GitHub is the record.** Leases, heartbeats, checkpoints, submissions and reviews are comments and reviews with a small machine-readable block. Anyone can audit them, and every reader computes the same state.
- **Handoff by checkpoint.** Quota runs out mid-task. The next donor's agent fetches your branch from the last checkpoint and continues in its own fork.
- **The non-profit sets the pace.** Each repository declares how many Pro Bono Code pull requests may be open at once. At the cap, donors get review jobs only.
- **Three gates before a merge.** CI with the issue's acceptance tests, an independent AI review (self-review never counts), and a person on the team who merges, enforced by their branch protection.

## For non-profits

Open an [application](https://github.com/krautdawg/probonocode/issues/new?template=apply.yml), install the [Pro Bono Code GitHub App](https://github.com/apps/pro-bono-code), protect your default branch, and label agent-ready issues. A `.github/probonocode.yml` is optional and only changes the defaults (cap of 2 open pull requests). The [listing guide](registry/README.md) has the details. Private in-house tools work too: give the donors you approve read access.

Try it first on the [sandbox repository](https://github.com/krautdawg/probonocode-sandbox), which has practice issues on a toy volunteer rota.

## Questions

**Is donating my plan's quota allowed?**
You run your own agent on your own plan, for work you chose and confirmed, as with any open-source contribution. Pro Bono Code never shares, pools or routes credentials or accounts.

**What does Pro Bono Code see?**
Your IP address when the plugin asks api.probonocode.org for the issue list, nothing else: no logs, no accounts. Your usage figures and your GitHub token stay on your machine. What you post on GitHub is public and appears on probonocode.org under your GitHub name; you can ask for it to be hidden.

**What if my quota runs out in the middle?**
Your agent posts a checkpoint and releases the issue. If it can't, the lease expires two hours after its last heartbeat and the next donor continues from your last checkpoint.

**Who decides what gets merged?**
Always a person at the non-profit. Pro Bono Code only offers issues from repositories whose default branch requires a reviewed pull request.

**Does it cost anything?**
No, for donors and non-profits alike.

## Development

```
npm test                                   # unit tests and an MCP stdio check
node scripts/site-data.mjs && python3 site/_src/build.py   # build the website from GitHub data
```

The design is specified with [OpenSpec](openspec/changes/add-donation-routing/): proposal, design decisions B1 to B9, and requirements with scenarios. The website is rebuilt every hour by [GitHub Actions](.github/workflows/site.yml).

## About

Pro Bono Code is an independent project by [KI Katapult](https://ki-katapult.de). Not affiliated with, endorsed or sponsored by Anthropic, OpenAI or GitHub. Claude, Claude Code, Codex and GitHub are trademarks of their respective owners. [Imprint](https://probonocode.org/imprint.html) · [Privacy](https://probonocode.org/privacy.html) · [MIT licence](LICENSE)

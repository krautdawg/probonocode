## Context

Prior art (December 2026): Good First Token (site, MCP, plugins, 60 projects, 13 outside merges), Tokens of Appreciation (skill, 14 social-impact projects, 78 PRs, 4 merged), Antipode (Claude Code plugin, cloud sessions, branch handoff, 11 PRs, 9 merged), Moochy (API-key donation). None targets non-profits as organisations, none enforces review capacity, and handoff exists only in Antipode.

Constraints:
- Anthropic forbids routing requests through Free/Pro/Max/Ultra credentials on behalf of others and collecting Claude.ai session tokens. Advertised plan limits assume ordinary individual use. Donors therefore run their own agents and confirm every project.
- Claude Code exposes `rate_limits.seven_day` only to the status line script, only for subscribers, only after the first reply in a session. Hooks do not receive it.
- Maintainer attention is the scarce resource. Projects are restricting AI PRs (Godot ban; GitHub settings to disable or limit PRs).

Stakeholders: donors (individuals now, companies with enterprise seats later), non-profit organisations, spec-writing partners such as Tech To The Rescue, the exchange operator.

## Goals / Non-Goals

**Goals:**
- Turn leftover weekly quota into merged non-profit work with one consent per cycle and per project.
- Let many agents from many donors complete one piece of work through checkpoints.
- Never send an organisation more PRs than it declared it can review.
- Keep GitHub as the system of record so the exchange stays small and auditable.

**Non-Goals:**
- Hosting agent sessions or holding any AI credentials.
- Writing specs for organisations (partners or the organisation's own tools do that).
- Payments, token accounting beyond estimates, or donor rewards.
- Automatic donation without a person's confirmation.

## Decisions

1. **Prompt inside sessions only.** The status line caches quota; a SessionStart hook prompts. Alternative: OS timer with desktop notification. Rejected for now: more install surface, and donors who open no session in the last day are not the target.
2. **Consent per cycle and per project.** Matches how donors think ("give this week's rest to X") and avoids repeated prompts across multi-session work. Alternative per session: too noisy.
3. **Donor's own cloud session.** Claude Code on the web or Codex cloud on the donor's plan. Alternative: exchange-hosted sandboxes. Rejected: needs Commercial Terms, makes the exchange a compute and liability holder.
4. **GitHub as the ledger.** Leases, checkpoints and reviews are assignments, labels, comments and PR reviews. Server keeps a rebuildable index only. Alternative: own database as source of truth. Rejected: duplicate state, less trust.
5. **Mandatory checkpoints.** Quota ends mid-task; without structured checkpoints donated work is lost. Fixed schema so a different agent and model can resume.
6. **Backpressure per organisation.** PR limit in `probonocode.yml`; at the limit only review jobs are offered. Directly addresses the main failure of prior art.
7. **Review as a job type.** Small remainders go to reviews, large ones to builds, so one donor pool covers both. Self-review allowed only as an extra layer.
8. **Enforce merge rules with GitHub branch protection.** Required checks, approving review and CODEOWNERS. The exchange only refuses to list unprotected repositories.
9. **Branches the next donor can push to.** The App creates a per-issue branch in the organisation's repository and grants scoped push access for a lease. Alternative: fork per donor, which breaks handoff.

### Components

- Donor plugin: status line script (cache writer), SessionStart hook (window check, prompt), skill (offer, claim, work loop, checkpoint, submit), MCP config.
- Server: GitHub App (webhooks, branch and assignment actions), index, matcher, lease manager with expiry job, MCP server (`offer`, `claim`, `heartbeat`, `checkpoint`, `submit`, `release`, `review`), website.

### Flow

cycle end near → prompt → offer request → three offers → claim (lease, assign, comment) → work in donor cloud session → draft PR + checkpoints → submit → CI → review job → org merge. Lease expiry or release at any point returns the issue to the pool with its checkpoint.

## Build decisions (v0.1, 2026-12-20)

These narrow decisions 3, 4 and 9 and the components above for the first build. The GitHub App, the server index and per-branch push access move to v0.2.

- B1 **No server.** The plugin ships a local stdio MCP server (Node 20+, no dependencies) that talks to the GitHub REST API with the donor's own token (`GITHUB_TOKEN`, else `gh auth token`). Pro Bono Code runs only a static website. Reason: nothing to host or secure, no credentials held, GitHub is literally the only state.
- B2 **Protocol in comments.** Leases, heartbeats, checkpoints, releases, submissions and reviews are GitHub comments from the donor's own account carrying a machine block `<!-- probono {json} -->` plus readable text. The comment author is the actor; markers by anyone else are ignored for that actor.
- B3 **Lease rules.** A lease comment holds `expires` (now + 2 h, never past the donor's reset) and `reset`. A heartbeat edits the same comment. A lease is active while `expires` is in the future and the same donor has posted no later release or submit marker. When two active leases exist, the lower comment id wins; the losing claim deletes its own comment and reports the issue as taken.
- B4 **Forks for handoff.** Donors work in their own fork on branch `pbc/<issue>-<slug>`. A checkpoint records fork, branch and SHA; the next donor fetches that branch, continues in their own fork and opens a draft PR that says it supersedes the earlier one. Commits keep each donor's authorship.
- B5 **Derived state.** Job type, stalls, PR-cap backpressure and review readiness are computed by every reader from issues, comments, PRs, check runs and reviews. One library computes them for the MCP server and the website build.
- B6 **Registry instead of App install.** Organisations join through a reviewed pull request to `registry/orgs.json` in the public repository. A merged entry is the verification record. Private repositories work when the organisation gives the donor read access; GitHub enforces that.
- B7 **Codex quota source.** The Codex plugin reads the newest `rate_limits` record in `~/.codex/sessions/**.jsonl` and uses the window with `window_minutes = 10080` (`used_percent`, `resets_at`). Same hook, same prompt rules as Claude Code.
- B8 **Website.** Static pages built from the registry by a GitHub Action every hour and published with GitHub Pages on probonocode.org. "Visible within one minute" becomes "within one hour" for v0.1.
- B9 **One public repository.** `krautdawg/probonocode` (MIT) is the marketplace for Claude Code and Codex, holds the plugin, registry, site and spec, and its README is the plugin's landing page.

## Risks / Trade-offs

- [Anthropic tightens rules on donated usage] → confirmation per project, own agents only, documented position; ready to add API-key donors.
- [`rate_limits` field changes or disappears] → cache is optional; donor can start a donation manually with a command.
- [Organisations without reviewers] → backpressure keeps them at their declared limit; partners can be listed as mergers.
- [Low spec quality produces stalls] → listing requires acceptance criteria; stall detection removes stuck issues.
- [Malicious or careless donor code] → independent AI review, required human merge, scoped branch access, private repos only for approved donors.
- [Scoped push access is not a native GitHub permission per branch] → v0.1 uses forks (B4).
- [Comment noise on organisation issues] → one lease comment per donor, edited in place for heartbeats; checkpoints only at the moments the spec requires.
- [Anyone can post a marker] → markers count only for their author and only on registry-listed repositories; merges still need the organisation's own people.

## Migration Plan

New project, no migration. Rollout: pilot with 3 organisations and about 10 issues, measured by merged PRs per donated cycle, before public launch.

## Open Questions

- Q1: Per-issue push access on public repositories: resolved for v0.1 by forks (B4); revisit with the GitHub App in v0.2.
- Q2: How to estimate the budget share of an issue before work starts (size label calibration from history).
- Q3: Non-profit verification source (e.g. TechSoup, national registers, manual).
- Q4: resolved by B7.
- Q5: resolved: Pro Bono Code, probonocode.org (probonocode.com redirects).

## Build decision B10 (2026-12-20): a server with a GitHub App

Tim decided (D1) to run a server now instead of waiting for v0.2. It replaces B1 ("no server") and the GitHub App part of the v0.2 plan.

- `server/` (Node 22, no dependencies) runs on the shared Coolify host at `https://api.probonocode.org` and reuses the plugin's shared library, so server, plugin and site compute the same state.
- The GitHub App "Pro Bono Code" sends webhooks (issues, issue comments, labels, pull requests, check runs, reviews, installations). Each event for a listed repository refreshes that repository in an in-memory cache. A sweep every 10 minutes catches missed events. There is no database: GitHub stays the record, and a restart rebuilds the cache.
- `GET /v1/repos` serves the cache. The plugin reads it for `projects` and `offers` and falls back to GitHub when the server is down; `claim` always re-checks on GitHub with the donor's token.
- Writes happen only in repositories whose owner installed the App: a notice when a leased issue is closed, the `pbc:stalled` label on and off, and one "setup needs attention" issue while the policy or protection is incomplete.
- Listing still needs the registry entry (verification). Installing the App alone lists nothing.
- Donor actions (lease, checkpoint, submit, review) stay on the donor's own account; the App never posts for a donor.

## Build decisions D2 and D3 (2026-12-21)

- D2: `.github/probonocode.yml` is optional. Installing the GitHub App is the opt-in; the file only changes the defaults (cap 2, label `agent-ready`, review by another donor). The registry entry still records the non-profit verification.
- D3: an issue needs only the label and a size label. Acceptance criteria are recommended; without them the agent writes criteria first and posts them in checkpoint 1. Coding guidelines come from the repository itself (CONTRIBUTING, AGENTS.md, CLAUDE.md, tests).
- D4 (rejected): branch protection stays required. An unprotected repository stays paused, and the App opens a setup issue.

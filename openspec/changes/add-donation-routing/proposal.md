## Why

Every week, paid AI coding plans (Claude Pro/Max/Ultra, ChatGPT plans with Codex) reset with unused quota, while non-profits have specified software work that nobody has capacity to build. Existing token-donation tools are side projects with low merge rates (e.g. 4 of 78 PRs merged for Tokens of Appreciation, December 2026), mainly because they push unreviewed PRs at maintainers who cannot absorb them and because work is lost when a donor's quota ends mid-task. Pro Bono Code (probonocode.org) routes leftover quota to non-profit issues with consent, backpressure and handoff built in, independent of any single partner organisation.

## What Changes

- A donor plugin for Claude Code and Codex that detects the end of a weekly quota cycle inside a session and asks the donor once per cycle whether to donate.
- A matcher, inside the plugin's local MCP server, that matches a donor's remaining budget to open non-profit issues, ranked by fit, organisation review capacity, urgency and the donor's causes.
- A claim lease on GitHub: claiming posts a structured lease comment from the donor's own account; the lease expires at the donor's reset or after 2 hours without a heartbeat.
- A required checkpoint and handoff protocol so many agents from many donors can continue the same piece of work.
- Review as a routable job type, with a review policy each organisation declares and GitHub enforces.
- Organisation onboarding through a reviewed entry in the public registry (`registry/orgs.json`) and a `.github/probonocode.yml` file. A GitHub App follows in v0.2.
- A static website (probonocode.org, rebuilt hourly) and the MCP server as two views of the same GitHub data, computed by one shared library.

## Capabilities

### New Capabilities
- `donation-prompt`: plugin-side detection of the quota cycle end, the consent prompt, and consent scope (once per cycle, once per project).
- `work-matching`: offer generation, ranking and organisation backpressure.
- `claim-lease`: claiming, lease lifetime, GitHub assignment and release.
- `work-handoff`: checkpoints, draft PRs and resumption by another donor's agent.
- `review-routing`: review jobs, the review ladder and merge rules.
- `org-onboarding`: registry entry, `probonocode.yml` policy, issue intake and the public website.

### Modified Capabilities
<!-- none: new project -->

## Impact

- New code: one public repository `krautdawg/probonocode` with the plugin (status line script, SessionStart hook, skills, local stdio MCP server with no dependencies), the registry, the static site and its build, and the OpenSpec.
- External dependencies: GitHub REST API with the donor's own GitHub token (`GITHUB_TOKEN` or `gh auth token`), GitHub Pages, Claude Code status line `rate_limits` data, Codex session-log `rate_limits` data, donors' own cloud agent sessions (Claude Code on the web, Codex cloud).
- Policy: donors always run their own agents on their own plans; the exchange never holds or routes AI credentials (Anthropic legal and compliance page, "Authentication and credential use").

## 1. Repository

- [x] 1.1 Public repository `krautdawg/probonocode` (MIT) with marketplace manifests for Claude Code (`.claude-plugin/marketplace.json`) and Codex (`.agents/plugins/marketplace.json`)
- [x] 1.2 CI: unit tests, `claude plugin validate --strict`, OpenSpec validation, site build check

## 2. Shared library (`plugins/pro-bono-code/server/lib`)

- [x] 2.1 GitHub client on the donor's token (`GITHUB_TOKEN`, else `gh auth token`; anonymous read for the site build)
- [x] 2.2 Marker format `<!-- probono {json} -->`: write and parse lease, checkpoint, release, submit, review
- [x] 2.3 Policy parser for `.github/probonocode.yml` (flat YAML subset) with validation
- [x] 2.4 Issue state: agent-ready check, size, lease holder and expiry, checkpoints, stall, job type
- [x] 2.5 Repository state: protection or pull-request ruleset, open `pbc/` PRs against the cap, review jobs from submit markers with green checks and no independent review
- [x] 2.6 Matcher: eligibility, ranking, at most three offers

## 3. MCP server (stdio, no dependencies)

- [x] 3.1 Tools `status`, `projects`, `offers`, `claim`, `heartbeat`, `checkpoint`, `release`, `submit`, `review`, `set_answer`
- [x] 3.2 Tool annotations; write tools state they post from the donor's GitHub account
- [x] 3.3 Local state in `~/.probonocode/` (cycle answers, active project, usage cache)

## 4. Plugin for Claude Code and Codex

- [x] 4.1 Manifests `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, `.mcp.json`, `hooks/hooks.json`
- [x] 4.2 Status line wrapper that caches `rate_limits.seven_day` and runs the donor's previous status line
- [x] 4.3 SessionStart hook: Claude cache or Codex session logs, window check, once per cycle and per project
- [x] 4.4 Skills: `donate` (prompt, budget, offers, confirm, work loop), `review-job`, `setup`
- [x] 4.5 Install both ways locally and run the hook and MCP server in each host

## 5. Registry and onboarding

- [x] 5.1 `registry/orgs.json` schema and a sandbox entry for end-to-end tests
- [x] 5.2 Organisation guide: policy file, labels, issue template with acceptance criteria, branch protection
- [x] 5.3 Sandbox repository with agent-ready test issues

## 6. Website

- [x] 6.1 Build the mockup's pages from registry data (projects, organisation, issue pages)
- [x] 6.2 Hourly GitHub Action build and GitHub Pages deploy on probonocode.org (DNS at hosting.de)

## 7. GitHub landing page

- [x] 7.1 README as the plugin's landing page (banner light, dark and compact, install per host, skills, how it works, FAQ)
- [ ] 7.2 Description, homepage, topics, social preview image (done except the social preview upload, which GitHub only allows in the web UI)

## 8. Verification

- [ ] 8.1 End-to-end on the sandbox: offers, claim, concurrent claim, heartbeat, checkpoint, release, resume, submit, review (done with one account; concurrent claim, a review from a second account and the merge still need a second GitHub account)
- [x] 8.2 Design QA of the live site

## 9. Later (v0.2)

- [ ] 9.1 GitHub App: assignment and per-branch push access (stall notices and policy issues moved to 10.2)
- [ ] 9.2 Pilot with 3 organisations and about 10 issues; measure merged PRs per donated cycle

## 10. Server and GitHub App (B10)

- [x] 10.1 Server with webhook verification, App auth, cache, sweep, `/v1/repos`, `/healthz`
- [x] 10.2 Closed-issue notice, stall label, setup issue; heartbeat refuses on closed issues
- [x] 10.3 Plugin and site read the server, with fallback to GitHub
- [x] 10.4 Deploy on Coolify at api.probonocode.org
- [x] 10.5 Register the GitHub App and install it on OpenVerein (not on krautdawg, Tim 2026-12-22)
- [x] 10.6 End to end on OpenVerein #270 (deleted after): webhook refresh, stall label, closed notice, heartbeat refused. Setup issue covered by code only

---
name: donate
description: Give leftover weekly AI quota to a verified non-profit through Pro Bono Code. Use when the donation prompt was accepted, when the user says "donate my quota", "pro bono", "work on a non-profit issue", or wants to continue their active Pro Bono Code project.
---

# Donate leftover quota

You work for a non-profit on the donor's own plan and GitHub account. The donor confirms every project. Never ask for, read or send AI credentials or tokens.

## 1. Budget

1. Call the `pro-bono-code` MCP tool `status`. If `active` is set and its lease is still the donor's, skip to step 4: this project is already confirmed.
2. Tell the donor what is left (`usage.remaining`, reset time) and ask how much to give (default: remaining minus `reserve_percent`) and whether to spend it on one issue or several small ones. If usage is unknown, ask for a rough percentage.
3. If the donor came from the prompt, call `set_answer` with `yes`, `no` or `later`.

## 2. Offers

Call `offers` with `budget_percent` (and `kinds: ["review"]` if the donor wants reviews only). Show at most three, each in one line: organisation, title, job type (build, continue, review), size and share of the week. If nothing fits, say so and stop. Do not ask again this cycle.

## 3. Confirm and claim

Ask the donor to confirm one offer by name. This is the only confirmation for this project; do not ask again in later sessions of the cycle. Then call `claim`. If it reports the issue as taken, offer the next one.

For a review job, use the `review-job` skill instead.

## 4. Work loop

1. Read the issue, its acceptance criteria, the repository's guidelines (CONTRIBUTING, AGENTS.md, CLAUDE.md, AI policy, tests and CI), and every earlier checkpoint (`projects` shows them, and the issue comments hold them). If the issue has no acceptance criteria (`hasCriteria` is false) and no checkpoint lists any, write 2–5 testable criteria from the issue and put them in the `done` and `next` fields of your first checkpoint, so maintainers and the next donor can see what "done" means.
2. Fork and branch with the donor's GitHub CLI:
   - new work: `gh repo fork <repo> --clone`, then `git switch -c pbc/<issue>-<short-slug>`
   - continue: fetch the latest checkpoint's `branch_repo` and `branch`, start from its `sha`, and keep the same branch name in the donor's fork
3. At the first push, open a draft PR against the organisation repository with `gh pr create --draft`. The body says `Closes #<issue>`, names any PR it supersedes, and carries this line: "Written by an AI agent (<agent>, <model>) with donated quota through Pro Bono Code. A person on your team decides what gets merged."
4. Call `heartbeat` about every 30 minutes and after each larger step.
5. After each acceptance criterion passes, and always before stopping, call `checkpoint` with every field. `tests` is "passing/total" for the acceptance criteria.
6. When all acceptance tests pass locally, mark the PR ready (`gh pr ready`) and call `submit` with the PR number.
7. If the donated budget or the quota is nearly used, push, then call `release` with a full checkpoint and the reason. The next donor continues from there.

## Rules

- Only work on the claimed issue. No drive-by refactors.
- Follow the repository's style, tests and licence. Never add secrets, telemetry or new dependencies the issue does not ask for.
- Questions for staff go into the checkpoint's `questions` field, not into new issues.

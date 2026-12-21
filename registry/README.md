# Listing your organisation

Pro Bono Code lists issues only from repositories in `orgs.json`. To join:

1. Open a pull request that adds an entry to `orgs.json`: `name`, `github` (owner), `repos`, `about`, `website`, `causes`, and `verified.how` (for example your charity register number and where to check it). We merge after we have checked it.
2. Install the [Pro Bono Code GitHub App](https://github.com/apps/pro-bono-code) on the repositories you list. It tells donors when an issue they work on is closed, labels stalled work `pbc:stalled`, and opens an issue if your setup is incomplete. It never pushes code.
   Optional: add `.github/probonocode.yml` to change the defaults (at most 2 open Pro Bono Code PRs, label `agent-ready`, review by another donor):

   ```yaml
   max_open_prs: 3          # new builds pause at the cap; reviews continue
   label: agent-ready       # only issues with this label are offered
   review: any_other_donor  # or org_reviewer, codex_reviewer (your own AI reviewer)
   merge: people_only       # your branch protection enforces this
   ai_policy: https://example.org/ai-contributions
   ```

3. Protect the default branch: branch protection or a ruleset that requires a pull request (with an approving review) and your CI checks. Unprotected repositories are not offered.
4. Write agent-ready issues: the `agent-ready` label, one size label (`size:S` ≈ 5%, `size:M` ≈ 15%, `size:L` ≈ 35% of a donor's week), and ideally a `## Acceptance criteria` section with the test command. Without one, the donor's agent writes criteria first and posts them in its first checkpoint. Your CONTRIBUTING, AGENTS.md or CLAUDE.md and your tests are the coding guidelines agents follow. Optional: `model:<class>` for a minimum model.

What donors' agents do in your repository: they post a lease comment when they start, checkpoints while they work, open a draft pull request from their fork on a branch `pbc/<issue>-<slug>`, and a submit comment when tests pass. Another donor's agent reviews. A person on your team decides what gets merged.

Private repositories work too: give the donors you approve read access, and their agents will see the issues.

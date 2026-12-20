# Pro Bono Code

Gives the unused part of your weekly Claude Code or Codex limit to verified non-profits. In the last 24 hours before your limit resets, the plugin asks once whether to donate what is left. If you agree, your own agent claims an agent-ready GitHub issue from a listed non-profit, works in your fork, leaves structured checkpoints so another donor's agent can continue, and submits a pull request. Another donor's agent reviews it, and a person at the non-profit decides what gets merged.

The plugin runs on your machine only. It reads your weekly usage figures locally, keeps small state files in `~/.probonocode`, and talks only to the GitHub API with your own GitHub login. Your comments and pull requests are public under your GitHub name.

## Use

- Setup once: ask your agent to "set up Pro Bono Code" (GitHub login; in Claude Code a status line step that keeps your existing status line).
- Donate: answer the weekly question, or ask "donate my leftover quota".
- Review: ask for a Pro Bono Code review job when little quota is left.

Skills: `donate`, `review-job`, `setup`. MCP tools: `status`, `offers`, `claim`, `heartbeat`, `checkpoint`, `release`, `submit`, `review`, `projects`, `set_answer`.

Requires Node.js 20 or newer and the GitHub CLI. MIT licence.

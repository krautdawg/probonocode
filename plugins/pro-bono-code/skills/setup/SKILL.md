---
name: setup
description: Set up Pro Bono Code after installing the plugin - GitHub login and, in Claude Code, the status line hook that lets the plugin see the weekly limit. Use when the user says "set up pro bono code" or status shows no GitHub user or no usage data.
---

# Setup

1. GitHub: run `gh auth status`. If it fails, ask the user to run `gh auth login` themselves (in Claude Code: `! gh auth login`). The plugin uses this login, or `GITHUB_TOKEN`, only to talk to api.github.com.
2. Weekly limit, Claude Code only: Claude Code shows the weekly limit only to the status line. Ask before changing settings, then run `node <this plugin's folder>/scripts/setup-statusline.mjs`. It keeps the user's existing status line and runs it after caching the limit in `~/.probonocode/usage-claude.json`. `--undo` restores the old status line. The limit appears after the next reply in a new session.
3. Codex needs no setup: the plugin reads the weekly window from Codex's own session logs on this machine.
4. Optional settings in `~/.probonocode/config.json`: `reserve_percent` (default 5), `floor_percent` (10), `lead_hours` (24), `paused_until` (ISO date).
5. Tell the user once: Pro Bono Code comments, pull requests and reviews are public under their GitHub name, and probonocode.org shows that name next to the work. They can ask for it to be hidden (see probonocode.org/privacy.html).
6. Call the MCP tool `status` and show the result.

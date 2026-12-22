#!/usr/bin/env python3
"""Builds probonocode.org from _src/pages/*.html (static) and _data/data.json (GitHub data).
Run: node scripts/site-data.mjs && python3 site/_src/build.py"""
import html, json, pathlib, re
from datetime import datetime

SRC = pathlib.Path(__file__).parent
OUT = SRC.parent
DATA = json.loads((OUT / "_data" / "data.json").read_text())
REPO = "https://github.com/krautdawg/probonocode"
NAV = [
    ("projects.html", "Open projects"),
    ("how-it-works.html", "How it works"),
    ("nonprofits.html", "For non-profits"),
    ("impact.html", "Impact"),
]
PCT = {"S": 5, "M": 15, "L": 35}
e = lambda s: html.escape(str(s if s is not None else ""), quote=True)


def layout(title, desc, body, section):
    def links(extra=""):
        return "".join(
            f'<a href="{h}"{" aria-current=\"page\"" if h == section else ""}>{t}</a>'
            for h, t in NAV
        ) + extra

    inst = f'<a href="install.html"{" aria-current=\"page\"" if section == "install.html" else ""}>Install plugin</a>'
    stamp = e(DATA["generated"][:16].replace("T", " "))
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="https://probonocode.org/assets/social-preview.png">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<script>(function(){{try{{var t=localStorage.getItem('pbc-theme');if(t)document.documentElement.dataset.theme=t;}}catch(e){{}}}})();</script>
<link rel="stylesheet" href="assets/fonts.css">
<link rel="stylesheet" href="assets/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="sheet">
  <header class="top">
    <a class="mark" href="index.html" aria-label="Pro Bono Code, home">
      <svg class="sbb-clock" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10.5" fill="var(--white)" stroke="var(--ink)" stroke-width="2"/>
        <line x1="12" y1="3.2" x2="12" y2="5.2" stroke="var(--ink)" stroke-width="1.6"/>
        <line x1="20.8" y1="12" x2="18.8" y2="12" stroke="var(--ink)" stroke-width="1.6"/>
        <line x1="12" y1="20.8" x2="12" y2="18.8" stroke="var(--ink)" stroke-width="1.6"/>
        <line x1="3.2" y1="12" x2="5.2" y2="12" stroke="var(--ink)" stroke-width="1.6"/>
        <line x1="12" y1="12" x2="8.2" y2="9.2" stroke="var(--ink)" stroke-width="1.9" stroke-linecap="square"/>
        <line x1="12" y1="12" x2="12" y2="5.6" stroke="var(--ink)" stroke-width="1.6" stroke-linecap="square"/>
        <g class="sbb-sec">
          <line x1="12" y1="14" x2="17.2" y2="8.8" stroke="var(--red-fill)" stroke-width="1.4"/>
          <circle cx="17.2" cy="8.8" r="2.1" fill="var(--red-fill)"/>
        </g>
      </svg>
      <span>Pro Bono Code</span>
    </a>
    <nav class="main" aria-label="Main">{links()}</nav>
    <div class="head-actions">
      <a class="btn primary" href="install.html">Install plugin</a>
      <button class="toggle" type="button" data-theme-toggle aria-label="Switch colour theme">Dark</button>
      <details class="menu"><summary>Menu</summary><nav aria-label="Main, mobile">{links(inst)}</nav></details>
    </div>
  </header>
  <main id="main">
{body}
  </main>
  <footer class="bottom">
    <nav aria-label="Footer">
      <a href="{REPO}">GitHub repository</a>
      <a href="nonprofits.html#apply">Register a non-profit</a>
      <a href="how-it-works.html#trust">Credential &amp; privacy safeguards</a>
      <a href="imprint.html">Imprint / Impressum</a>
      <a href="privacy.html">Privacy policy</a>
    </nav>
    <div class="foot-legal">
      <span>Pro Bono Code is an independent public-interest project by KI Katapult. Not affiliated with, endorsed, or sponsored by Anthropic, OpenAI, or GitHub. Claude, Claude Code, Codex, and GitHub are trademarks of their respective owners.</span>
      <span>Synchronised from GitHub at {stamp} UTC</span>
    </div>
  </footer>
</div>
<script src="assets/site.js"></script>
</body>
</html>
"""


def slug(full, n=None):
    s = full.replace("/", "--")
    return f"issue-{s}-{n}.html" if n is not None else f"org-{s.split('--')[0]}.html"


def hm(iso):
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).strftime("%a %d %b %H:%M UTC")


def verified_text(org):
    v = org.get("verified")
    if isinstance(v, dict):
        parts = [v.get("how"), v.get("date")]
        return ", ".join(str(x) for x in parts if x)
    if isinstance(v, str):
        return v
    return "Registry entry reviewed"


def state_badges(i):
    if not i.get("agentReady", True):
        reasons = "; ".join(i.get("reasons") or ["specification incomplete"])
        return f'<span class="badge muted-b">Needs specification</span><span>{e(reasons)}</span>'
    if i.get("stalled"):
        return '<span class="badge muted-b">Paused</span><span>Three checkpoints without test progress</span>'
    k = i["kind"]
    if k == "review":
        return '<span class="badge rev">Needs independent review</span><span>Automated checks passing</span>'
    if k == "awaiting-merge":
        return '<span class="badge open">Reviewed</span><span>Ready for maintainer merge</span>'
    if k == "awaiting-ci":
        return '<span class="badge muted-b">Submitted</span><span>Running repository checks</span>'
    if i.get("holder"):
        return f'<span class="badge">Active lease until {e(hm(i["holder"]["expires"]))}</span><span>Assigned to @{e(i["holder"]["user"])}</span>'
    if i["checkpoints"]:
        c = i["checkpoints"][-1]
        return f'<span class="badge">Checkpoint {len(i["checkpoints"])} recorded</span><span>{e(c.get("tests"))} tests passing · ready to resume</span>'
    note = "Acceptance criteria included" if i.get("hasCriteria", True) else "Agent drafts acceptance criteria first"
    return f'<span class="badge open">Open for dispatch</span><span>{note}</span>'


def size_bars(size):
    n = {"S": 1, "M": 2, "L": 3}.get(size, 1)
    return "".join(f'<i class="{"on" if x < n else ""}"></i>' for x in range(3))


def kind_label(kind):
    return {"build": "Implementation", "continue": "Continuation", "review": "Independent review"}.get(kind, kind.capitalize())


def row(i, repo):
    kind = "review" if i["kind"] in ("review", "awaiting-merge", "awaiting-ci") else i["kind"]
    eff_size = i["size"] if kind != "review" else "S"
    cost = 5 if kind == "review" else PCT.get(i["size"], 5)
    repo_short = repo["full"].split("/")[1]
    sandbox_note = " · Practice sandbox" if repo["sandbox"] else ""
    return f"""        <li class="row-i" data-kind="{e(kind)}" data-size="{e(eff_size)}">
          <div class="row-kind"><strong>{e(kind_label(kind))}</strong>{e(repo.get("language") or "Repository")}</div>
          <div class="row-main">
            <h3><a href="{slug(repo["full"], i["number"])}">{e(i["title"])}</a></h3>
            <div class="row-org">{e(repo["orgName"])} · <code>{e(repo_short)} #{i["number"]}</code>{sandbox_note}</div>
          </div>
          <div class="row-state">{state_badges(i)}</div>
          <div class="row-fit">Requires ~{cost}% week<div class="size-meter" aria-label="Estimated size {e(eff_size)}">{size_bars(eff_size)}</div></div>
        </li>"""


LISTED = [
    (i, r)
    for r in DATA["repos"]
    if not r.get("error")
    for i in r["issues"]
    if i["agentReady"] and not r["paused"]
]
LISTED.sort(key=lambda p: (p[1]["sandbox"], p[0]["kind"] != "continue", p[0]["created_at"]))
REAL = [p for p in LISTED if not p[1]["sandbox"]]


def matcher_rows():
    """Builds 3 representative live offers across cost tiers (5%, 15%, 25%) for the home interactive matcher."""
    chosen = []
    # Pick a 5% review or small issue
    smalls = [(i, r) for i, r in LISTED if (i["kind"] == "review" or PCT.get(i["size"], 5) == 5)]
    meds = [(i, r) for i, r in LISTED if i["kind"] != "review" and PCT.get(i["size"], 5) >= 15]
    if smalls:
        i, r = smalls[0]
        is_rev = i["kind"] == "review"
        badge_cls = "badge rev" if is_rev else "badge"
        chosen.append(
            f'<li class="offer-row" data-offer-cost="5"><div><strong><a href="{slug(r["full"], i["number"])}">{e(i["title"])}</a></strong>'
            f'<div class="offer-meta">{e(kind_label("review" if is_rev else i["kind"]))} · {e(r["orgName"])} ({e(r["full"].split("/")[1])} #{i["number"]})</div></div>'
            f'<span class="{badge_cls}">Requires 5%</span></li>'
        )
    if meds:
        i, r = meds[0]
        chosen.append(
            f'<li class="offer-row" data-offer-cost="15"><div><strong><a href="{slug(r["full"], i["number"])}">{e(i["title"])}</a></strong>'
            f'<div class="offer-meta">{e(kind_label(i["kind"]))} · {e(r["orgName"])} ({e(r["full"].split("/")[1])} #{i["number"]})</div></div>'
            f'<span class="badge">Requires 15%</span></li>'
        )
    elif len(smalls) > 1:
        i, r = smalls[1]
        chosen.append(
            f'<li class="offer-row" data-offer-cost="15"><div><strong><a href="{slug(r["full"], i["number"])}">{e(i["title"])}</a></strong>'
            f'<div class="offer-meta">{e(kind_label(i["kind"]))} · {e(r["orgName"])}</div></div>'
            f'<span class="badge">Requires 15%</span></li>'
        )
    chosen.append(
        '<li class="offer-row" data-offer-cost="25"><div><strong>Multi-checkpoint feature continuation</strong>'
        '<div class="offer-meta">Resumes an earlier donor’s verified draft pull request when larger charity specifications arrive</div></div>'
        '<span class="badge">Requires 25%</span></li>'
    )
    return "\n".join(chosen)


def md(text):
    """Small Markdown subset for issue bodies: headings, task lists, lists, inline code, paragraphs."""
    out, para, inlist = [], [], False

    def inline(s):
        s = e(s)
        s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
        return re.sub(r"`([^`]+)`", r"<code>\1</code>", s)

    def flush():
        nonlocal para
        if para:
            out.append("<p>" + inline(" ".join(para)) + "</p>")
            para = []

    for line in (text or "").splitlines():
        if re.match(r"^\s*---+\s*$", line):
            flush()
            continue
        m = re.match(r"^(#{1,6})\s+(.*)", line)
        t = re.match(r"^\s*[-*]\s+\[( |x|X)\]\s+(.*)", line)
        l = re.match(r"^\s*[-*]\s+(.*)", line)
        if (t or l) and not inlist:
            flush()
            out.append('<ul class="check">' if t else "<ul>")
            inlist = True
        if not (t or l) and inlist:
            out.append("</ul>")
            inlist = False
        if m:
            flush()
            out.append(f"<h2>{inline(m.group(2))}</h2>")
        elif t:
            out.append(f'<li class="{"done" if t.group(1) != " " else ""}">{inline(t.group(2))}</li>')
        elif l:
            out.append(f"<li>{inline(l.group(1))}</li>")
        elif not line.strip():
            flush()
        else:
            para.append(line.strip())
    flush()
    if inlist:
        out.append("</ul>")
    return "\n".join(out)


def issue_page(i, repo):
    full = repo["full"]
    gh_url = i["url"]
    cps = i["checkpoints"]
    relay_items = []
    for n, c in enumerate(cps, 1):
        relay_items.append(
            f'<li class="done"><span class="relay-when">{e(hm(c["at"]))} · @{e(c["by"])}</span>'
            f'<p><strong>Checkpoint {n}:</strong> {e(c.get("done"))} — Next step: {e(c.get("next"))} '
            f'(<code>{e(c.get("tests"))}</code> tests passing, <a href="{e(c["url"])}">recorded on GitHub</a>).</p></li>'
        )
    if i["kind"] in ("build", "continue"):
        next_step = (
            f'Fetch branch <code>{e(cps[-1]["branch_repo"])}:{e(cps[-1]["branch"])}</code> and continue from the last verified commit.'
            if cps
            else f'Fork repository, create branch <code>pbc/{i["number"]}-...</code>, and open a draft pull request on the first push.'
        )
        label_next = f"Checkpoint {len(cps) + 1} (available)" if cps else "Initial two-hour lease (available)"
        relay_items.append(f'<li class="now"><span class="relay-when">{label_next}</span><p>{next_step}</p></li>')

    relay_html = "".join(relay_items) or '<li><span class="relay-when">Awaiting dispatch</span><p>No active lease or checkpoint has been recorded on this issue yet.</p></li>'

    pr = i.get("pr") or {}
    ci = pr.get("ci")
    reviewer_desc = (
        "An independent donor’s coding agent verifies test coverage and diff safety."
        if repo["policy"].get("review") == "any_other_donor"
        else "Reviewed according to the organisation’s configured automated review policy."
    )
    ladder = f"""<ol class="ladder">
          <li>
            <span class="ladder-state {"pass" if ci == "green" else ""}">{"Passing" if ci == "green" else (e(ci).capitalize() if ci else "Pending")}</span>
            <strong>Automated test suite</strong>
            <p>Runs on every commit pushed to the pull request.</p>
          </li>
          <li>
            <span class="ladder-state {"pass" if pr.get("independentReviews") else ""}">{"Approved" if pr.get("independentReviews") else "Pending"}</span>
            <strong>Independent AI review</strong>
            <p>{reviewer_desc} Self-review is never accepted.</p>
          </li>
          <li>
            <span class="ladder-state {"pass" if pr.get("merged") else ""}">{"Merged" if pr.get("merged") else "Awaiting staff"}</span>
            <strong>Human maintainer merge</strong>
            <p>A member of {e(repo["orgName"])} decides what enters the protected default branch.</p>
          </li>
        </ol>"""

    holder = i.get("holder")
    ask = f"Work on {full}#{i['number']} with Pro Bono Code"
    cost = 5 if i["kind"] == "review" else PCT.get(i["size"], 5)
    primary_badge = state_badges(i).split("</span>")[0] + "</span>"
    sandbox_badge = ' <span class="badge muted-b">Practice sandbox</span>' if repo["sandbox"] else ""

    lease_copy = (
        f"<p class=\"sub\">Currently leased by <strong>@{e(holder['user'])}</strong> until {e(hm(holder['expires']))}. If their session ends without a heartbeat, the task returns automatically to the open pool.</p>"
        if holder
        else "<p class=\"sub\">With the Pro Bono Code plugin installed in Claude Code or Codex, paste this prompt into your session to claim or review this task:</p>"
    )

    body = f"""    <section class="page-intro">
      <p class="crumbs"><a href="projects.html">Open projects</a> / <a href="{slug(full)}">{e(repo["orgName"])}</a> / {e(full.split("/")[1])} #{i["number"]}</p>
      <h1>{e(i["title"])}</h1>
      <p class="lede">{primary_badge}{sandbox_badge} &nbsp; Estimated budget: ~{cost}% of a weekly allowance (size {e(i["size"])}) · <a href="{e(gh_url)}">Inspect original issue on GitHub</a></p>
    </section>

    <div class="grid-split-7-5">
      <article class="cell prose">
        {md(i.get("body", ""))}
        <h2>Checkpoint &amp; handoff log</h2>
        <p class="sub">Before any two-hour lease ends, the donor’s agent writes a structured checkpoint onto GitHub so another contributor can continue seamlessly if weekly quota runs out mid-task.</p>
        <ol class="relay">{relay_html}</ol>
        <h2>Three-stage merge verification</h2>
        {ladder}
      </article>
      <aside class="cell alum">
        <h3>Claim from your terminal</h3>
        {lease_copy}
        <div class="cmd"><code id="ask">{e(ask)}</code><button type="button" data-copy="#ask">Copy</button></div>
        <p class="sub" style="font-size:var(--t-sm);margin-bottom:32px">Haven’t added the plugin yet? Follow the two-minute <a href="install.html">installation guide</a>.</p>

        <h3>Repository details</h3>
        <dl class="kv" style="margin-top:14px">
          <dt>Organisation</dt><dd><a href="{slug(full)}">{e(repo["orgName"])}</a></dd>
          <dt>Repository</dt><dd><a class="mono" href="{e(repo["url"])}">{e(full)}</a></dd>
          <dt>Estimated cost</dt><dd>Size {e(i["size"])} (~{cost}% of a weekly plan)</dd>
          <dt>GitHub labels</dt><dd>{e(", ".join(i["labels"]))}</dd>
          <dt>Open PR limit</dt><dd>{repo["openPbc"]} of {e(repo["policy"].get("max_open_prs"))} slots currently occupied</dd>
          {"<dt>Open pull request</dt><dd><a href='" + e(pr.get("url")) + "'>Pull request #" + e(pr.get("number")) + "</a></dd>" if pr else ""}
        </dl>
      </aside>
    </div>"""
    return layout(
        f'{i["title"]} · {repo["orgName"]} · Pro Bono Code',
        f'Public-interest software issue from {repo["orgName"]}: {i["title"]}',
        body,
        "projects.html",
    )


def org_page(org):
    repos = [r for r in DATA["repos"] if r.get("org") == org["github"]]
    rows, needs, repo_blocks = [], [], []
    for r in repos:
        if r.get("error"):
            repo_blocks.append(f'<div style="margin-bottom:28px"><h3><code>{e(r["full"])}</code></h3><p class="sub">{e(r["error"])}</p></div>')
            continue
        cap = r["policy"].get("max_open_prs") or 0
        on = min(r["openPbc"], cap)
        meter = "".join(f'<i class="{"on" if x < on else ""}"></i>' for x in range(cap))
        status_items = "".join(f"<li>{e(x)}</li>" for x in r["pauseReasons"]) or "<li>Branch protection active; accepting Pro Bono Code contributions.</li>"
        repo_blocks.append(
            f'<div style="margin-bottom:32px">'
            f'<h3><a class="mono" href="{e(r["url"])}">{e(r["full"])}</a></h3>'
            f'<div class="meter" aria-hidden="true">{meter}</div>'
            f'<p style="font-weight:600;margin-bottom:8px">{r["openPbc"]} of {cap} concurrent pull-request slots occupied</p>'
            f'<ul class="sub" style="padding-left:1.2em;margin:0;font-size:0.9375rem">{status_items}</ul>'
            f'</div>'
        )
        for i in r["issues"]:
            if i["agentReady"] and not r["paused"]:
                rows.append(row(i, r))
            elif not i["agentReady"]:
                needs.append(
                    f'<li><a href="{e(i["url"])}">{e(i["title"])}</a> — <span class="sub">{e("; ".join(i["reasons"]))}</span></li>'
                )

    merged = [m for m in DATA["merged"] if m["repo"].startswith(org["github"] + "/")]
    mrows = (
        "".join(
            f'<tr><td class="mono"><a href="{e(m["url"])}">#{m["number"]}</a></td><td>{e(m["title"])}</td><td>{e(m["merged_at"][:10])}</td><td>{e(m["merged_by"] or "")}</td></tr>'
            for m in merged
        )
        or '<tr><td colspan="4" class="sub">No pull requests have been merged for this organisation yet.</td></tr>'
    )
    initials = "".join(w[0] for w in org["name"].split()[:2]).upper()
    ext_url = org.get("website") or f'https://github.com/{org["github"]}'
    ext_label = "Organisation website" if org.get("website") else "GitHub profile"
    ver_badge = (
        '<span class="badge muted-b">Practice sandbox</span>'
        if org.get("sandbox")
        else '<span class="badge open">Verified non-profit</span>'
    )

    needs_section = (
        f'<h2 style="margin:40px 0 14px">Issues awaiting specification details</h2><ul class="prose">{"".join(needs)}</ul>'
        if needs
        else ""
    )

    body = f"""    <section class="page-intro">
      <p class="crumbs"><a href="projects.html">Open projects</a> / {e(org["name"])}</p>
      <div class="org-head">
        <div class="avatar" aria-hidden="true">{e(initials)}</div>
        <div>
          <h1>{e(org["name"])}</h1>
          <p class="sub" style="margin-top:8px">{e(org.get("about"))}</p>
        </div>
        <a class="btn" href="{e(ext_url)}">{ext_label}</a>
      </div>
      <p style="margin-top:22px;font-size:0.95rem" class="sub">{ver_badge} &nbsp; Verification record: {e(verified_text(org))}</p>
    </section>

    <div class="grid-split-7-5">
      <div class="cell">
        <h2 style="margin-bottom:18px">Open tasks ready for dispatch</h2>
        <ul class="rows">{"".join(rows) or '<li style="padding:20px 0" class="sub">No open tasks are queued for dispatch right now.</li>'}</ul>
        {needs_section}
        <h2 style="margin:42px 0 16px">Completed &amp; merged pull requests</h2>
        <div class="scroll-x">
          <table class="log">
            <thead><tr><th>PR</th><th>Contribution</th><th>Merged date</th><th>Merged by</th></tr></thead>
            <tbody>{mrows}</tbody>
          </table>
        </div>
      </div>
      <aside class="cell alum">
        <h2 style="font-size:1.5rem;margin-bottom:18px">Repository capacity</h2>
        {"".join(repo_blocks)}
      </aside>
    </div>"""
    return layout(f'{org["name"]} · Pro Bono Code', org.get("about", ""), body, "projects.html")


def projects_page():
    real_n = len(REAL)
    real_orgs = len({r["org"] for _, r in REAL})
    if real_n:
        issue_word = "open issue" if real_n == 1 else "open issues"
        org_word = "verified non-profit" if real_orgs == 1 else "verified non-profits"
        head = f"{real_n} {issue_word} from {real_orgs} {org_word}, plus practice tasks"
        lede = (
            "Every task listed below is read directly from public GitHub repositories with branch protection active. "
            "Use the allowance slider to preview what fits your remaining weekly budget, then claim the work inside your own Claude Code or Codex session."
        )
    else:
        head = "Open dispatch directory and sandbox tasks"
        lede = (
            "While our first cohort of registered charities finalises onboarding, you can test the complete lease, checkpoint, and independent review workflow on the public volunteer-rota sandbox below."
        )

    body = f"""    <section class="page-intro">
      <h1>{e(head)}</h1>
      <p class="lede">{lede}</p>
    </section>

    <section class="dispatch-controls" aria-label="Filter open issues by remaining quota">
      <div class="quota-control">
        <label for="quota">
          <span>Remaining weekly allowance on your plan</span>
          <output for="quota" data-qval>30% remaining</output>
        </label>
        <input class="swiss-range" id="quota" type="range" min="5" max="100" step="5" value="30">
        <p class="sub" style="font-size:var(--t-sm);margin-top:6px">Inside your terminal, the plugin reads this percentage automatically from your local Claude Code status line or Codex session log.</p>
      </div>
      <form class="filters" aria-label="Filter by assignment type" onsubmit="return false">
        <fieldset>
          <legend>Filter by assignment type</legend>
          <label class="chip"><input type="checkbox" name="kind" value="build"><span>Implementation</span></label>
          <label class="chip"><input type="checkbox" name="kind" value="continue"><span>Continuation</span></label>
          <label class="chip"><input type="checkbox" name="kind" value="review"><span>Independent review</span></label>
        </fieldset>
      </form>
    </section>

    <section class="cell">
      <h2 style="margin-bottom:14px">Available tasks</h2>
      <p class="count-bar" data-count aria-live="polite"></p>
      <ul class="rows" data-rows>
{"".join(row(i, r) for i, r in LISTED)}
      </ul>
      <p class="sub" style="padding:24px 0 0" data-empty hidden>No tasks fit that remaining allowance and filter selection. Compact independent review assignments begin at roughly 5% of a weekly plan.</p>
    </section>

    <div class="grid-2">
      <div class="cell">
        <h3>Claiming happens from your own workstation</h3>
        <p class="sub" style="margin-top:10px">We never run hosted agents or hold your tokens. Once the <a href="install.html">Pro Bono Code plugin</a> is installed, ask your agent to show open Pro Bono Code offers at any point, or wait for its single weekly prompt during the final twenty-four hours before your plan resets.</p>
      </div>
      <div class="cell alum">
        <h3>Run a registered charity or civic association?</h3>
        <p class="sub" style="margin-top:10px">List open-source or private repositories under your own pull-request concurrency ceiling so volunteer contributions arrive only as fast as your maintainers can review them.</p>
        <p style="margin-top:18px"><a class="btn" href="nonprofits.html#apply">Register a non-profit repository</a></p>
      </div>
    </div>"""
    return layout(
        "Open projects · Pro Bono Code",
        "GitHub issues from verified non-profits, sized against your remaining weekly Claude Code or Codex allowance.",
        body,
        "projects.html",
    )


def impact_page():
    s = DATA["stats"]
    rate = f'{s["merged"] / s["cycles"]:.2f}' if s["cycles"] else "—"
    merged = [m for m in DATA["merged"] if not m["sandbox"]]
    mrows = (
        "".join(
            f'<tr><td>{e(m["merged_at"][:10])}</td><td>{e(m["org"])}</td><td><a href="{e(m["url"])}">{e(m["title"])}</a></td><td>{e(m["merged_by"] or "")}</td></tr>'
            for m in merged[:20]
        )
        or '<tr><td colspan="4" class="sub">No non-profit pull requests have been merged yet. Completed merges appear here automatically within an hour of landing on GitHub.</td></tr>'
    )
    body = f"""    <section class="page-intro">
      <h1>We measure merged pull requests, never raw tokens spent.</h1>
      <p class="lede">Donated compute only helps a charity when a human maintainer actually merges the resulting software into production. Every figure on this page is computed directly from public GitHub leases, pull requests, and branch merges, excluding sandbox practice runs.</p>
    </section>

    <section class="grid-4" aria-label="Live GitHub impact metrics">
      <div class="cell stat-cell"><b>{rate}</b><span>Merged PRs per donated cycle</span></div>
      <div class="cell stat-cell"><b>{s["merged"]}</b><span>Non-profit pull requests merged</span></div>
      <div class="cell stat-cell"><b>{s["cycles"]}</b><span>Weekly donor cycles contributed</span></div>
      <div class="cell stat-cell"><b>{s["orgs"]}</b><span>Verified non-profits active</span></div>
    </section>

    <section class="cell">
      <h2 style="margin-bottom:18px">Recent non-profit merges</h2>
      <div class="scroll-x">
        <table class="log">
          <thead><tr><th>Date merged</th><th>Organisation</th><th>Pull request</th><th>Merged by</th></tr></thead>
          <tbody>{mrows}</tbody>
        </table>
      </div>
    </section>

    <div class="grid-2">
      <div class="cell">
        <h3>Why merge efficiency is our primary benchmark</h3>
        <p class="sub" style="margin-top:10px">Earlier token-donation experiments celebrated millions of donated tokens while leaving more than ninety percent of generated pull requests unmerged on maintainers’ desks. Tracking merged pull requests per donated weekly cycle holds our matching rules honest: if merge rates dip, specifications need tightening or concurrency caps need lowering.</p>
      </div>
      <div class="cell alum">
        <h3>Sandbox validation activity</h3>
        <p class="sub" style="margin-top:10px">End-to-end protocol testing happens separately in <code>krautdawg/probonocode-sandbox</code> so practice leases never inflate real charity figures. Current sandbox activity recorded on GitHub: <strong>{s["cycles_sandbox"]}</strong> practice cycles and <strong>{s["merged_sandbox"]}</strong> merged pull requests.</p>
      </div>
    </div>"""
    return layout(
        "Impact · Pro Bono Code",
        "Merged pull requests per donated weekly cycle, audited directly from public GitHub records.",
        body,
        "impact.html",
    )


def teaser_rows():
    pick = LISTED[:4]
    return "\n".join(row(i, r) for i, r in pick) or '<li style="padding:20px 0" class="sub">No open tasks are queued right now.</li>'


for p in sorted((SRC / "pages").glob("*.html")):
    raw = p.read_text()
    m = re.match(r"<!--\s*title:(.*?)\|desc:(.*?)\|section:(.*?)\s*-->\n", raw, re.S)
    assert m, f"{p.name}: missing header comment"
    body_html = (
        raw[m.end():]
        .replace("@@ROWS@@", teaser_rows())
        .replace("@@MATCHER_ROWS@@", matcher_rows())
        .replace("@@COUNT@@", str(len(LISTED)))
    )
    (OUT / p.name).write_text(layout(m[1].strip(), m[2].strip(), body_html, m[3].strip()))

(OUT / "projects.html").write_text(projects_page())
(OUT / "impact.html").write_text(impact_page())
for org in DATA["orgs"]:
    (OUT / slug(org["github"] + "/x")).write_text(org_page(org))
for i, r in [(i, r) for r in DATA["repos"] if not r.get("error") for i in r["issues"]]:
    (OUT / slug(r["full"], i["number"])).write_text(issue_page(i, r))
(OUT / "CNAME").write_text("probonocode.org\n")
print("built", len(list(OUT.glob("*.html"))), "pages")

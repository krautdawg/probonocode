#!/usr/bin/env python3
"""Builds probonocode.org from _src/pages/*.html (static) and _data/data.json (GitHub data).
Run: node scripts/site-data.mjs && python3 site/_src/build.py"""
import html, json, pathlib, re
from datetime import datetime, timezone

SRC = pathlib.Path(__file__).parent
OUT = SRC.parent
DATA = json.loads((OUT / "_data" / "data.json").read_text())
REPO = "https://github.com/krautdawg/probonocode"
NAV = [("projects.html", "Open projects"), ("how-it-works.html", "How it works"),
       ("nonprofits.html", "For non-profits"), ("impact.html", "Impact")]
PCT = {"S": 5, "M": 15, "L": 35}
e = lambda s: html.escape(str(s if s is not None else ""), quote=True)


def layout(title, desc, body, section):
    def links(extra=""):
        return "".join(f'<a href="{h}"{" aria-current=\"page\"" if h == section else ""}>{t}</a>' for h, t in NAV) + extra
    inst = f'<a href="install.html"{" aria-current=\"page\"" if section == "install.html" else ""}>Install plugin</a>'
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
<header class="top">
  <div class="wrap">
    <a class="mark" href="index.html" aria-label="Pro Bono Code, home"><i aria-hidden="true"></i>Pro Bono Code</a>
    <nav class="main" aria-label="Main">{links()}</nav>
    <a class="btn primary" href="install.html">Install plugin</a>
    <button class="toggle" type="button" data-theme-toggle aria-label="Switch colour theme">Dark</button>
    <details class="menu"><summary>Menu</summary><nav aria-label="Main, mobile">{links(inst)}</nav></details>
  </div>
</header>
<main id="main">
{body}
</main>
<footer>
  <div class="wrap">
    <nav aria-label="Footer"><a href="{REPO}">GitHub</a><a href="nonprofits.html#apply">Apply as a non-profit</a><a href="how-it-works.html#trust">Trust and safety</a><a href="imprint.html">Imprint / Impressum</a><a href="privacy.html">Privacy</a></nav>
    <span>Pro Bono Code is an independent project by KI Katapult. Not affiliated with, endorsed or sponsored by Anthropic, OpenAI or GitHub. Claude, Claude Code, Codex and GitHub are trademarks of their respective owners.</span>
    <span class="mono">Data from GitHub, updated {e(DATA["generated"][:16].replace("T", " "))} UTC</span>
  </div>
</footer>
<script src="assets/site.js"></script>
</body>
</html>
"""


def slug(full, n=None):
    s = full.replace("/", "--")
    return f"issue-{s}-{n}.html" if n is not None else f"org-{s.split('--')[0]}.html"


def hm(iso):
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).strftime("%a %d %b %H:%M UTC")


def state_badges(i):
    if not i.get("agentReady", True):
        return '<span class="b full">needs work</span><span>' + e("; ".join(i["reasons"])) + "</span>"
    if i.get("stalled"):
        return '<span class="b full">stalled</span><span>three checkpoints without progress</span>'
    k = i["kind"]
    if k == "review":
        return '<span class="b review">needs AI review</span><span>CI passed</span>'
    if k == "awaiting-merge":
        return '<span class="b review">reviewed</span><span>waiting for the team to merge</span>'
    if k == "awaiting-ci":
        return '<span class="b">submitted</span><span>waiting for CI</span>'
    if i.get("holder"):
        return f'<span class="b lease">leased · until {e(hm(i["holder"]["expires"]))}</span><span>a donor is working on it</span>'
    if i["checkpoints"]:
        c = i["checkpoints"][-1]
        return f'<span class="b lease">checkpoint {len(i["checkpoints"])}</span><span>{e(c.get("tests"))} tests · next donor picks up</span>'
    return '<span class="b open">open</span><span>' + ('acceptance criteria ready' if i.get("hasCriteria") else 'agent writes criteria first') + '</span>'


def size_bars(size):
    n = {"S": 1, "M": 2, "L": 3}.get(size, 0)
    return "".join(f'<i class="{"on" if x < n else ""}"></i>' for x in range(3))


def row(i, repo):
    kind = "review" if i["kind"] in ("review", "awaiting-merge", "awaiting-ci") else i["kind"]
    tags = ' <span class="b priv">test issue · sandbox</span>' if repo["sandbox"] else ""
    cost = 5 if kind == "review" else PCT.get(i["size"], 0)
    return f'''<li class="row-i" data-kind="{kind}" data-size="{e(i["size"]) if kind != "review" else "S"}">
          <div class="kind"><b>{kind}</b>{e(repo.get("language") or "")}</div>
          <div><h3><a href="{slug(repo["full"], i["number"])}">{e(i["title"])}</a></h3><div class="org">{e(repo["orgName"])} · <span class="mono">{e(repo["full"].split("/")[1])} #{i["number"]}</span></div><div class="tags">{tags}</div></div>
          <div class="state">{state_badges(i)}</div>
          <div class="fit">≈ {cost}% of a week<div class="size" aria-label="size {e(i["size"])}">{size_bars(i["size"] if kind != "review" else "S")}</div></div>
        </li>'''


LISTED = [(i, r) for r in DATA["repos"] if not r.get("error") for i in r["issues"] if i["agentReady"] and not r["paused"]]
LISTED.sort(key=lambda p: (p[1]["sandbox"], p[0]["kind"] != "continue", p[0]["created_at"]))
REAL = [p for p in LISTED if not p[1]["sandbox"]]


def md(text):
    """Small Markdown subset for issue bodies: headings, task lists, lists, inline code, paragraphs."""
    out, para, inlist = [], [], False
    def inline(s):
        s = e(s)
        return re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    def flush():
        nonlocal para
        if para: out.append("<p>" + inline(" ".join(para)) + "</p>"); para = []
    for line in (text or "").splitlines():
        m = re.match(r"^(#{1,6})\s+(.*)", line)
        t = re.match(r"^\s*[-*]\s+\[( |x|X)\]\s+(.*)", line)
        l = re.match(r"^\s*[-*]\s+(.*)", line)
        if (t or l) and not inlist:
            flush(); out.append('<ul class="check">' if t else "<ul>"); inlist = True
        if not (t or l) and inlist:
            out.append("</ul>"); inlist = False
        if m: flush(); out.append(f"<h2>{inline(m.group(2))}</h2>")
        elif t: out.append(f'<li class="{"done" if t.group(1) != " " else ""}">{inline(t.group(2))}</li>')
        elif l: out.append(f"<li>{inline(l.group(1))}</li>")
        elif not line.strip(): flush()
        else: para.append(line.strip())
    flush()
    if inlist: out.append("</ul>")
    return "\n".join(out)


def issue_page(i, repo):
    full = repo["full"]
    gh_url = i["url"]
    cps = i["checkpoints"]
    relay = "".join(f'<li class="done"><span class="when">{e(hm(c["at"]))} · @{e(c["by"])}</span><p><b>Checkpoint {n}.</b> {e(c.get("done"))} Next: {e(c.get("next"))} <span class="mono">({e(c.get("tests"))} tests)</span> <a href="{e(c["url"])}">on GitHub</a></p></li>' for n, c in enumerate(cps, 1))
    if i["kind"] in ("build", "continue"):
        relay += f'<li class="now"><span class="when">next · you?</span><p><b>{"Checkpoint " + str(len(cps) + 1) if cps else "First lease"}.</b> {"Continue from " + e(cps[-1]["branch_repo"]) + ":" + e(cps[-1]["branch"]) if cps else "Fork, branch pbc/" + str(i["number"]) + "-…, draft PR at the first push."}</p></li>'
    pr = i.get("pr") or {}
    ci = pr.get("ci")
    ladder = f'''<ol class="ladder">
          <li><span class="st {"pass" if ci == "green" else ""}">{"● passing" if ci == "green" else "○ " + (ci or "waiting")}</span><b>CI acceptance tests</b><p>Run on every push to the pull request.</p></li>
          <li><span class="st {"pass" if pr.get("independentReviews") else ""}">{"● done" if pr.get("independentReviews") else "○ waiting"}</span><b>Independent AI review</b><p>{"Another donor's agent" if repo["policy"].get("review") == "any_other_donor" else "The organisation's own reviewer"}. Self-review does not count.</p></li>
          <li><span class="st {"pass" if pr.get("merged") else ""}">{"● merged" if pr.get("merged") else "○ waiting"}</span><b>Human merge</b><p>A person at {e(repo["orgName"])}. Enforced by branch protection.</p></li>
        </ol>'''
    holder = i.get("holder")
    ask = f"Work on {full}#{i['number']} with Pro Bono Code"
    body = f'''  <div class="wrap">
    <p class="crumbs"><a href="projects.html">Open projects</a> / <a href="{slug(full)}">{e(repo["orgName"])}</a> / {e(full.split("/")[1])} #{i["number"]}</p>
    <div class="page-head">
      <span class="index">{e(i["kind"])} · ≈ {PCT.get(i["size"], 5)}% of a week · size {e(i["size"])}</span>
      <h1>{e(i["title"])}</h1>
      <p style="margin-top:var(--s3)">{state_badges(i).split("</span>")[0]}</span> {'<span class="b priv">test issue · sandbox</span>' if repo["sandbox"] else ""} <a class="mono" href="{e(gh_url)}">view on GitHub</a></p>
    </div>
    <div class="split pad cta-first">
      <div class="prose">
        {md(i.get("body", ""))}
        <h2>Relay so far</h2>
        <p class="muted">Each donor's agent leaves a checkpoint on the issue before its lease ends. The next agent reads it and starts where the last one stopped.</p>
        <ol class="relay">{relay or '<li class="now"><span class="when">nobody yet</span><p>No lease or checkpoint so far.</p></li>'}</ol>
        <h2>Review ladder</h2>
        {ladder}
      </div>
      <aside>
        <div class="aside-card">
          <h2>Pick this up</h2>
          {"<p class='muted' style='font-size:.9375rem'>Leased by @" + e(holder["user"]) + " until " + e(hm(holder["expires"])) + ". It returns to the pool if their heartbeat stops.</p>" if holder else "<p class='muted' style='font-size:.9375rem'>With the plugin installed, tell your agent:</p>"}
          <div class="cmd" style="margin-top:0"><code id="ask">{e(ask)}</code><button type="button" data-copy="#ask">Copy</button></div>
          <p class="mono muted">Claude Code or Codex. No plugin yet? <a href="install.html">Install it</a>.</p>
        </div>
        <div class="aside-card">
          <dl class="kv">
            <dt>org</dt><dd><a href="{slug(full)}">{e(repo["orgName"])}</a></dd>
            <dt>repo</dt><dd><a class="mono" href="{e(repo["url"])}">{e(full)}</a></dd>
            <dt>size</dt><dd>{e(i["size"])}, about {PCT.get(i["size"], 5)}% of a weekly limit</dd>
            <dt>labels</dt><dd>{e(", ".join(i["labels"]))}</dd>
            <dt>org PR cap</dt><dd>{repo["openPbc"]} of {e(repo["policy"].get("max_open_prs"))} open</dd>
            {"<dt>pull request</dt><dd><a href='" + e(pr.get("url")) + "'>#" + e(pr.get("number")) + "</a></dd>" if pr else ""}
          </dl>
        </div>
      </aside>
    </div>
  </div>'''
    return layout(f'{i["title"]} · {repo["orgName"]} · Pro Bono Code', f'Agent-ready issue from {repo["orgName"]}: {i["title"]}', body, "projects.html")


def org_page(org):
    repos = [r for r in DATA["repos"] if r.get("org") == org["github"]]
    rows, needs, repo_cards = [], [], []
    for r in repos:
        if r.get("error"):
            repo_cards.append(f'<div class="aside-card"><h2 class="mono">{e(r["full"])}</h2><p class="muted">{e(r["error"])}</p></div>')
            continue
        on = min(r["openPbc"], r["policy"].get("max_open_prs") or 0)
        cap = r["policy"].get("max_open_prs") or 0
        meter = "".join(f'<i class="{"on" if x < on else ""}"></i>' for x in range(cap))
        status = "".join(f"<li>{e(x)}</li>" for x in r["pauseReasons"]) or "<li>listed and accepting work</li>"
        repo_cards.append(f'<div class="aside-card"><h2><a class="mono" href="{e(r["url"])}">{e(r["full"])}</a></h2><div class="meter" aria-hidden="true">{meter}</div><p class="mono">{r["openPbc"]} of {cap} open Pro Bono Code PRs</p><ul class="muted" style="font-size:.9375rem;padding-left:1.1em;margin:0">{status}</ul></div>')
        for i in r["issues"]:
            if i["agentReady"] and not r["paused"]: rows.append(row(i, r))
            elif not i["agentReady"]: needs.append(f'<li><a href="{e(i["url"])}">{e(i["title"])}</a> <span class="muted">· {e("; ".join(i["reasons"]))}</span></li>')
    merged = [m for m in DATA["merged"] if m["repo"].startswith(org["github"] + "/")]
    mrows = "".join(f'<tr><td class="mono"><a href="{e(m["url"])}">#{m["number"]}</a></td><td>{e(m["title"])}</td><td class="mono">{e(m["merged_at"][:10])}</td><td>{e(m["merged_by"] or "")}</td></tr>' for m in merged) or '<tr><td colspan="4" class="muted">Nothing merged yet.</td></tr>'
    initials = "".join(w[0] for w in org["name"].split()[:2]).upper()
    body = f'''  <div class="wrap">
    <p class="crumbs"><a href="projects.html">Open projects</a> / {e(org["name"])}</p>
    <div class="page-head">
      <div class="org-head">
        <div class="avatar" aria-hidden="true">{e(initials)}</div>
        <div><h1 style="font-size:var(--t3)">{e(org["name"])}</h1><p class="muted" style="margin:var(--s2) 0 0">{e(org.get("about"))}</p></div>
        <a class="btn ghost" href="{e(org.get("website"))}">Website</a>
      </div>
      <p style="margin-top:var(--s4)">{'<span class="b priv">sandbox · not a non-profit</span>' if org.get("sandbox") else '<span class="b open">verified</span>'} <span class="mono muted">verified: {e(org.get("verified", {}).get("how"))}, {e(org.get("verified", {}).get("date"))}</span></p>
    </div>
    <div class="split pad">
      <div>
        <h2 style="font-size:var(--t2);margin-bottom:var(--s3)">Open issues</h2>
        <ul class="rows">{"".join(rows) or '<li class="empty">No agent-ready issues open right now.</li>'}</ul>
        {('<h2 style="font-size:var(--t2);margin:var(--s6) 0 var(--s3)">Needs work before it can be offered</h2><ul class="prose">' + "".join(needs) + "</ul>") if needs else ""}
        <h2 style="font-size:var(--t2);margin:var(--s6) 0 var(--s3)">Merged</h2>
        <div class="scroll-x"><table class="log"><thead><tr><th>PR</th><th>What</th><th>Merged</th><th>By</th></tr></thead><tbody>{mrows}</tbody></table></div>
      </div>
      <aside>{"".join(repo_cards)}</aside>
    </div>
  </div>'''
    return layout(f'{org["name"]} · Pro Bono Code', org.get("about", ""), body, "projects.html")


def projects_page():
    n, orgs = len(LISTED), len({r["full"].split("/")[0] for _, r in LISTED})
    real_n = len(REAL)
    head = f"{real_n} agent-ready issues from {len({r['org'] for _, r in REAL})} non-profits" if real_n else "The pilot is starting"
    lede = ("Each one is a GitHub issue with a goal, acceptance criteria and a size. You can browse here; claiming happens in Claude Code or Codex, so the lease and the work stay on your own account."
            if real_n else "No non-profit is listed yet. Until the first ones join, the sandbox below lets you try the whole flow on practice issues. Run a non-profit? <a href=\"nonprofits.html#apply\">Apply for the pilot</a>.")
    body = f'''  <div class="wrap">
    <div class="page-head">
      <span class="index">open projects</span>
      <h1>{e(head)}</h1>
      <p class="lede">{lede}</p>
    </div>
    <div class="quota">
      <label for="quota">How much of your week is left?</label>
      <div class="qbar"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><i class="fill"></i>
        <input id="quota" type="range" min="5" max="100" step="1" value="31" aria-describedby="quota-hint"></div>
      <output class="qval" for="quota" data-qval>31% left</output>
    </div>
    <p id="quota-hint" class="mono muted" style="margin-top:var(--s2)">The plugin reads this from your usage limit. Here you set it by hand.</p>
    <form class="filters" aria-label="Filter issues" onsubmit="return false">
      <fieldset><legend>Job</legend>
        <label class="chip"><input type="checkbox" name="kind" value="build"><span>Build</span></label>
        <label class="chip"><input type="checkbox" name="kind" value="continue"><span>Continue</span></label>
        <label class="chip"><input type="checkbox" name="kind" value="review"><span>Review</span></label>
      </fieldset>
    </form>
    <p class="count" data-count aria-live="polite"></p>
    <ul class="rows" data-rows>
        {"".join(row(i, r) for i, r in LISTED)}
    </ul>
    <p class="empty" data-empty hidden>Nothing fits that much quota. Review jobs start at about 5% of a week.</p>
    <div class="status">
      <span class="mono">from your agent</span>
      <p>Inside Claude Code or Codex the plugin offers the same list, already sized to what is left of your week. Ask your agent for Pro Bono Code offers any time, or wait for the question in your last 24 hours.</p>
    </div>
    <div class="pad"></div>
  </div>'''
    return layout("Open projects · Pro Bono Code", "Agent-ready GitHub issues from verified non-profits, sized against a weekly AI usage limit.", body, "projects.html")


def impact_page():
    s = DATA["stats"]
    rate = f'{s["merged"] / s["cycles"]:.2f}' if s["cycles"] else "–"
    merged = [m for m in DATA["merged"] if not m["sandbox"]]
    mrows = "".join(f'<tr><td class="mono">{e(m["merged_at"][:10])}</td><td>{e(m["org"])}</td><td><a href="{e(m["url"])}">{e(m["title"])}</a></td><td>{e(m["merged_by"] or "")}</td></tr>' for m in merged[:20]) or '<tr><td colspan="4" class="muted">No merges yet. The first ones will appear here within an hour of the merge.</td></tr>'
    body = f'''  <div class="wrap">
    <div class="page-head">
      <span class="index">impact</span>
      <h1>We count merges, not tokens</h1>
      <p class="lede">A donated week only matters if the non-profit merges the result. Every number here is read from GitHub: lease comments, pull requests and merges. Sandbox practice is left out.</p>
    </div>
    <div class="pad">
      <div class="figures">
        <div><b>{rate}</b><span>merged PRs per donated cycle</span></div>
        <div><b>{s["merged"]}</b><span>PRs merged</span></div>
        <div><b>{s["cycles"]}</b><span>cycles donated</span></div>
        <div><b>{s["orgs"]}</b><span>non-profits listed</span></div>
      </div>
      <h2 style="font-size:var(--t2);margin:var(--s6) 0 var(--s3)">Recent merges</h2>
      <div class="scroll-x"><table class="log"><thead><tr><th>Merged</th><th>Organisation</th><th>What</th><th>By</th></tr></thead><tbody>{mrows}</tbody></table></div>
      <div class="status">
        <span class="mono">why this number</span>
        <p>Merged PRs per donated cycle tells donors whether their week did anything, and tells us when an issue was too vague. A cycle is one donor's weekly limit, counted once per lease. Sandbox so far: {s["cycles_sandbox"]} cycles, {s["merged_sandbox"]} merges.</p>
      </div>
    </div>
  </div>'''
    return layout("Impact · Pro Bono Code", "Merged pull requests per donated cycle, read straight from GitHub.", body, "impact.html")


def teaser_rows():
    pick = (REAL or LISTED)[:4]
    return "".join(row(i, r) for i, r in pick) or '<li class="empty">No open issues right now.</li>'


for p in sorted((SRC / "pages").glob("*.html")):
    raw = p.read_text()
    m = re.match(r"<!--\s*title:(.*?)\|desc:(.*?)\|section:(.*?)\s*-->\n", raw, re.S)
    assert m, f"{p.name}: missing header comment"
    raw = raw[m.end():].replace("@@ROWS@@", teaser_rows()).replace("@@COUNT@@", str(len(REAL) or len(LISTED)))
    (OUT / p.name).write_text(layout(m[1].strip(), m[2].strip(), raw, m[3].strip()))
(OUT / "projects.html").write_text(projects_page())
(OUT / "impact.html").write_text(impact_page())
for org in DATA["orgs"]:
    (OUT / slug(org["github"] + "/x")).write_text(org_page(org))
for i, r in [(i, r) for r in DATA["repos"] if not r.get("error") for i in r["issues"]]:
    (OUT / slug(r["full"], i["number"])).write_text(issue_page(i, r))
(OUT / "CNAME").write_text("probonocode.org\n")
print("built", len(list(OUT.glob("*.html"))), "pages")

#!/usr/bin/env python3
"""Keeps the start page (index.html) and the big numbers in the page heads
in step with the rest of the site.

The start page shows the latest issue and one card per section with a number.
Every number is derived from the files in this repo, nothing is typed by hand:

  latest issue   first entry of issues/index.html
  Map            map/data.js (features by type, countries)
  Tenders        tenders/tenders.json (entries, countries)
  Projects       folders under projects/
  Issues         folders under issues/
  Library        library/index.html (.libcard entries, country headings)
  Reader answers answers/index.html (first Field Note section: question, answers)

The section pages show the same number in their head, between the comments
<!--st:KEY--> and <!--/st:KEY-->: library (sources), tenders (tenders),
projects (projects) and issues (issues). A generator only has to emit the
markers, this script fills in the number.

Usage:
  python3 .github/scripts/home_update.py [site_dir]          rewrite the pages
  python3 .github/scripts/home_update.py --check [site_dir]  exit 1 if one is out of date

Run it after any routine that changes one of the files above, before committing.
"""
import html
import json
import os
import re
import sys

ICON = {
    "map": '<path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    "tenders": '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
    "projects": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10"/><path d="M7 13h10"/><path d="M7 17h6"/>',
    "issues": '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
    "library": '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M8 7h7"/><path d="M8 11h7"/>',
    "answers": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8"/><path d="M8 13h5"/>',
}


def icon(k):
    return ('<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + ICON[k] + "</svg>")


def plural(n, one, many):
    return f"{n} {one if n == 1 else many}"


def facts(root):
    def read(rel):
        with open(os.path.join(root, rel), encoding="utf-8") as f:
            return f.read()

    def subdirs(rel):
        d = os.path.join(root, rel)
        return [x for x in os.listdir(d) if os.path.isfile(os.path.join(d, x, "index.html"))]

    f = {}
    arch = read("issues/index.html")
    m = re.search(r'<li><a href="/issues/(\d+)/".*?<h2><a href="/issues/\1/">(.*?)</a></h2><p class="d">(.*?)</p>', arch, re.S)
    if not m:
        raise SystemExit("home_update: cannot read the latest issue from issues/index.html")
    f["issue_n"], f["issue_title"], f["issue_date"] = int(m.group(1)), html.unescape(m.group(2)), html.unescape(m.group(3))
    if not os.path.isfile(os.path.join(root, "issues", str(f["issue_n"]), "header.png")):
        raise SystemExit(f"home_update: issues/{f['issue_n']}/header.png missing")
    og = f"og/issue-{f['issue_n']}.png"
    f["og_image"] = og if os.path.isfile(os.path.join(root, og)) else f"issues/{f['issue_n']}/header.png"
    f["issues"] = len([x for x in subdirs("issues") if x.isdigit()])

    raw = read("map/data.js")
    feats = json.JSONDecoder().raw_decode(raw.split("=", 1)[1].strip())[0]["features"]
    f["map_projects"] = sum(1 for x in feats if x["properties"].get("type") == "project")
    f["map_tenders"] = sum(1 for x in feats if x["properties"].get("type") == "tender")
    f["map_countries"] = len({x["properties"].get("country") for x in feats if x["properties"].get("country")})

    ten = json.loads(read("tenders/tenders.json"))["entries"]
    f["tenders"] = len(ten)
    f["tender_countries"] = len({e.get("country") for e in ten if e.get("country")})

    f["projects"] = len(subdirs("projects"))

    lib = read("library/index.html")
    f["sources"] = len(re.findall(r'class="libcard\b', lib))
    heads = re.findall(r'<h2 class="ss-h2" id="lib-([^"]+)"', lib)
    f["source_countries"] = len([h for h in heads if h != "europeeuwide"])

    ans = read("answers/index.html")
    m = re.search(r'<section id="field-note-(\d+)"><h2>Field Note #\1: (.*?)</h2>(.*?)</section>', ans, re.S)
    if not m:
        raise SystemExit("home_update: cannot read the current question from answers/index.html")
    f["note_n"], f["note_q"] = int(m.group(1)), html.unescape(m.group(2))
    f["note_answers"] = len(re.findall(r'<div class="card"', m.group(3)))
    return f


def blocks(f):
    e = html.escape
    n = f["issue_n"]
    latest = (
        f'<a class="hm-latest" href="/issues/{n}/"><img src="/issues/{n}/header.png" alt="{e(f["issue_title"])}" '
        f'width="1200" height="627"/><span><b>Latest issue</b> · #{n} · {e(f["issue_date"])}</span></a>'
    )
    cta = f'<a class="hm-b2" href="/issues/{n}/">Read the latest issue</a>'

    def card(cls, href, key, name, big, text, go, tag=""):
        t = f'<span class="tag">{tag}</span>' if tag else ""
        return (f'<a class="hm-c{cls}" href="{href}">{t}<span class="t">{icon(key)} {name}</span>'
                f'<span class="big">{big}</span><p>{text}</p><span class="go">{go}</span></a>')

    # one blank line between cards: two pull requests that each change a different
    # card (map numbers, tender numbers) then merge without a conflict
    cards = "\n\n".join([
        card(" feat", "/map/", "map", "Map",
             f'{plural(f["map_projects"], "project", "projects")}, {plural(f["map_tenders"], "tender", "tenders")}',
             f'Every project and open tender on one map of Europe, across {plural(f["map_countries"], "country", "countries")}. Filter by what you supply.',
             "Open the map", "Start here"),
        card("", "/tenders/", "tenders", "Tenders",
             f'<span id="hm-tn">{plural(f["tenders"], "tender and call", "tenders and calls")}</span>',
             f'Tenders and funding calls in {plural(f["tender_countries"], "country", "countries")}, sorted by deadline, each linked to the original notice.<span id="hm-next"></span>',
             "See all deadlines", "Updated weekly"),
        card("", "/projects/", "projects", "Projects",
             plural(f["projects"], "project", "projects"),
             "Geothermal projects with their own page: status, operator and sources.",
             "Browse projects"),
        card("", "/issues/", "issues", "Issues",
             plural(f["issues"], "issue", "issues"),
             "Every SpudSignal issue in full, newest first.",
             "Read the archive"),
        card("", "/library/", "library", "Library",
             plural(f["sources"], "source", "sources"),
             f'Primary sources from {plural(f["source_countries"], "country", "countries")} and the EU: registers, portals and funding programmes.',
             "Open the library"),
        card(" ask", f'/answers/#field-note-{f["note_n"]}', "answers", "Reader answers",
             e(f["note_q"]),
             f'The question from Field Note #{f["note_n"]}. '
             + (f'{plural(f["note_answers"], "answer", "answers")} so far, published with name and role.'
                if f["note_answers"] else "Be the first to answer. Answers are published only with consent, with name and role."),
             "Read and answer", "This week\u2019s question"),
    ])
    return {"latest": latest, "cta": cta, "cards": cards}


def render(page, f):
    for key, body in blocks(f).items():
        rx = re.compile(rf"(<!--hm:{key}-->).*?(<!--/hm:{key}-->)", re.S)
        if len(rx.findall(page)) != 1:
            raise SystemExit(f"home_update: index.html must contain exactly one <!--hm:{key}--> block")
        page = rx.sub(lambda m: m.group(1) + body + m.group(2), page)
    img = "https://spudsignal.com/" + f["og_image"]
    alt = html.escape(f["issue_title"])
    for rx, new in (
        (r'<meta content="[^"]*" property="og:image"/>', f'<meta content="{img}" property="og:image"/>'),
        (r'<meta content="[^"]*" name="twitter:image"/>', f'<meta content="{img}" name="twitter:image"/>'),
        (r'<meta content="[^"]*" property="og:image:alt"/>', f'<meta content="{alt}" property="og:image:alt"/>'),
    ):
        if len(re.findall(rx, page)) != 1:
            raise SystemExit(f"home_update: index.html head: expected exactly one match for {rx}")
        page = re.sub(rx, lambda m: new, page)
    return page


# page -> (marker key, key in facts())
STATS = {
    "library/index.html": ("sources", "sources"),
    "tenders/index.html": ("tenders", "tenders"),
    "projects/index.html": ("projects", "projects"),
    "issues/index.html": ("issues", "issues"),
}


def render_stat(page, key, n, rel="page"):
    rx = re.compile(rf"(<!--st:{key}-->).*?(<!--/st:{key}-->)", re.S)
    if len(rx.findall(page)) != 1:
        raise SystemExit(f"home_update: {rel} must contain exactly one <!--st:{key}--> number in its head")
    return rx.sub(lambda m: f"{m.group(1)}{n}{m.group(2)}", page)


def stale(root):
    """Returns {relative path: (old text, new text)} for every page this script keeps."""
    f = facts(root)
    out = {}

    def read(rel):
        with open(os.path.join(root, rel), encoding="utf-8") as fh:
            return fh.read()

    old = read("index.html")
    out["index.html"] = (old, render(old, f))
    for rel, (key, fact) in STATS.items():
        old = read(rel)
        out[rel] = (old, render_stat(old, key, f[fact], rel))
    return out


def main(argv):
    check = "--check" in argv
    args = [a for a in argv if not a.startswith("--")]
    root = args[0] if args else "."
    changed = [(rel, new) for rel, (old, new) in stale(root).items() if new != old]
    if check:
        for rel, _ in changed:
            print(f"{rel}: out of date; run python3 .github/scripts/home_update.py")
        return 1 if changed else 0
    for rel, new in changed:
        with open(os.path.join(root, rel), "w", encoding="utf-8") as fh:
            fh.write(new)
        print(f"{rel} updated")
    if not changed:
        print("start page and page heads already up to date")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

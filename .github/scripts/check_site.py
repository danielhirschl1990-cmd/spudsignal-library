#!/usr/bin/env python3
"""Checks the published site (the repo root is what GitHub Pages serves).

Runs on every pull request against main. No network access needed.
Every count is derived from the files themselves, nothing is hard-wired,
so a week with more or fewer entries passes as long as the pages agree
with their own data.

Usage:
  python3 .github/scripts/check_site.py [site_dir]
  python3 .github/scripts/check_site.py --selftest
"""
import html
import json
import os
import re
import shutil
import sys
import tempfile
from html.parser import HTMLParser

sys.dont_write_bytecode = True  # the repo root is published, keep it free of __pycache__
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import home_update  # noqa: E402

PAGES = ["index.html", "library/index.html", "tenders/index.html", "map/index.html",
         "projects/index.html", "whats-new/index.html"]
TABBED = ["index.html", "library/index.html", "tenders/index.html", "map/index.html", "projects/index.html"]

# Must never be published (GitHub Pages serves the whole repo).
FORBIDDEN_PATHS = [
    (re.compile(r"(^|/)handoff(/|$)"), "handoff/ folder (internal build notes)"),
    (re.compile(r"(^|/)pretabs(/|$)"), "pretabs/ folder (generator state)"),
    (re.compile(r"(^|/)generators[^/]*(/|$)"), "generator folder"),
    (re.compile(r"(^|/)pr-check(/|$)"), "PR screenshot folder"),
    (re.compile(r"data\.geojson$"), "map/data.geojson (ODbL: display only, no download)"),
    (re.compile(r"crosswalk[^/]*\.(csv|json|md)$", re.I), "map crosswalk (contains pin coordinates)"),
    (re.compile(r"(^|/)(PAUSE|README-CLAUDE|APPLY)\.md$"), "internal bot notes"),
    (re.compile(r"(^|/)\.env|\.(pem|key)$"), "secret/credential file"),
]

# Placeholders and leftovers that must not go live. Case-sensitive on purpose
# ("placeholder=" is a normal HTML attribute).
PLACEHOLDERS = [
    re.compile(r"set at go-live", re.I),
    re.compile(r"\bTODO\b"), re.compile(r"\bFIXME\b"), re.compile(r"\bTBD\b"),
    re.compile(r"\bXXX\b"), re.compile(r"\bPLACEHOLDER\b"),
    re.compile(r"\[EDITOR"), re.compile(r"lorem ipsum", re.I),
]
# Old texts that Update 2.0 removed (README checklist). Checked on the 5 pages.
REMOVED_TEXTS = ["Clear all filters", "listings", "Projects &amp; wells (#1", "Projects & wells (#1",
                 "?pins=b", "?hdr=b", "?past=show"]

H05 = ("Liability: entries are provided for information only, without guarantee of "
       "completeness or accuracy; the original document is authoritative.")

def first_difference(page, want, ctx=40):
    """Show where two HTML snippets first differ: position plus context on both sides."""
    i = next((k for k, (x, y) in enumerate(zip(page, want)) if x != y), min(len(page), len(want)))
    start = max(0, i - ctx)
    def cut(s):
        return ("…" if start else "") + s[start:i + ctx] + ("…" if len(s) > i + ctx else "")
    return f"first difference at character {i + 1}: page {cut(page)!r} vs map {cut(want)!r}"


# One project row on /projects/: Name, Stage, Region, Status, Source
PROJECT_ROW = re.compile(r"<tr><td>(.*?)</td><td>(.*?)</td><td>(.*?)</td><td>(.*?)</td><td>(.*?)</td></tr>")

TEXT_EXT = (".html", ".js", ".mjs", ".css", ".json", ".ics", ".webmanifest", ".xml", ".txt", ".svg")
SKIP_DIRS = {".git", ".github", "node_modules"}
SKIP_TEXT_SCAN = ("map/vendor/", "audience/")  # third-party code; audience/ holds audit notes


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if v and k in ("href", "src") and not (tag == "a" and k == "src"):
                self.refs.append(v)


class Check:
    def __init__(self, root):
        self.root = root
        self.errors = []
        self.warnings = []  # shown, but do not fail the check

    def err(self, msg):
        self.errors.append(msg)

    def read(self, rel):
        with open(os.path.join(self.root, rel), encoding="utf-8") as f:
            return f.read()

    def exists(self, rel):
        return os.path.exists(os.path.join(self.root, rel))

    def files(self):
        for d, dirs, fs in os.walk(self.root):
            dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
            for f in fs:
                yield os.path.relpath(os.path.join(d, f), self.root).replace(os.sep, "/")

    # 1. nothing internal gets published
    def forbidden_paths(self):
        for rel in self.files():
            for rx, why in FORBIDDEN_PATHS:
                if rx.search(rel):
                    self.err(f"{rel}: must not be published ({why})")

    # 2. no placeholders in published text files
    def placeholders(self):
        for rel in self.files():
            if not rel.endswith(TEXT_EXT) or rel.startswith(SKIP_TEXT_SCAN):
                continue
            try:
                s = self.read(rel)
            except UnicodeDecodeError:
                continue
            for rx in PLACEHOLDERS:
                for m in rx.finditer(s):
                    line = s.count("\n", 0, m.start()) + 1
                    self.err(f"{rel}:{line}: placeholder left in output: {m.group(0)!r}")
        for rel in PAGES:
            if not self.exists(rel):
                continue
            s = self.read(rel)
            for t in REMOVED_TEXTS:
                if t in s:
                    self.err(f"{rel}: old text that Update 2.0 removed is back: {t!r}")

    # 3. every page has the shell: tabs, footer, legal text, skip link
    def pages(self):
        for rel in PAGES:
            if not self.exists(rel):
                self.err(f"{rel}: page missing")
                continue
            s = self.read(rel)
            if not re.search(r'<meta[^>]+name="?viewport', s):
                self.err(f"{rel}: no viewport meta tag")
            if not re.search(r"<title>[^<]+</title>", s):
                self.err(f"{rel}: empty or missing <title>")
            if s.count("data-ss-footer") != 1:
                self.err(f"{rel}: expected exactly 1 shared footer, found {s.count('data-ss-footer')}")
            n = s.count(H05)
            if n != 1:
                self.err(f"{rel}: liability sentence (H05) must appear exactly once, found {n}")
            for t in ("Impressum", "Privacy", "Skip to content", 'href="/whats-new/"'):
                if t not in s:
                    self.err(f"{rel}: missing {t!r}")
        for rel in TABBED:
            if self.exists(rel) and 'data-ss-tabs="2.0"' not in self.read(rel)[:3000]:
                self.err(f'{rel}: tab bar marker data-ss-tabs="2.0" missing')

    # 4. counts on the pages match the data (derived, never fixed numbers)
    def counts(self):
        if self.exists("library/index.html"):
            s = self.read("library/index.html")
            n = len(re.findall(r'class="libcard\b', s))
            if n == 0:
                self.err("library/index.html: no Library entries (.libcard) found")
            heads = re.findall(r'<h2 class="ss-h2" id="lib-([^"]+)"', s)
            countries = len([h for h in heads if h != "europeeuwide"])
            m = re.search(r'id="ss-hcount">(\d+) entries<', s)
            if not m:
                self.err("library/index.html: header count '<N> entries' not found")
            elif int(m.group(1)) != n:
                self.err(f"library/index.html: header says {m.group(1)} entries, page has {n}")
            for m in re.finditer(r"(\d+) primary sources from (\d+) countries", s):
                if int(m.group(1)) != n:
                    self.err(f"library/index.html: meta text says {m.group(1)} sources, page has {n}")
                if int(m.group(2)) != countries:
                    self.err(f"library/index.html: meta text says {m.group(2)} countries, page has {countries}")
            m = re.search(r"(\d+) countries \+ EU", s)
            if m and int(m.group(1)) != countries:
                self.err(f"library/index.html: header says {m.group(1)} countries, page has {countries}")

        if self.exists("tenders/tenders.json") and self.exists("tenders/index.html"):
            tj = json.loads(self.read("tenders/tenders.json"))
            entries = tj.get("entries", [])
            s = self.read("tenders/index.html")
            cards = re.findall(r'<article class="card"[^>]*data-uid="([^"]+)"', s)
            m = re.search(r'<script type="application/json" id="data">(.*?)</script>', s, re.S)
            embedded = json.loads(m.group(1)).get("entries", []) if m else None
            if embedded is None:
                self.err("tenders/index.html: embedded #data JSON not found")
            elif embedded != entries:
                diff = [e["uid"] for e, f in zip(embedded, entries) if e != f]
                self.err("tenders/index.html: embedded data differs from tenders/tenders.json"
                         + (f" (entries {', '.join(diff[:5])})" if diff else f" ({len(embedded)} vs {len(entries)} entries)"))
            if sorted(cards) != sorted(e["uid"] for e in entries):
                self.err(f"tenders/index.html: {len(cards)} cards, tenders.json has {len(entries)} entries")
            for e in entries:
                if not self.exists(f"tenders/ics/{e['uid']}.ics"):
                    self.err(f"tenders/ics/{e['uid']}.ics missing (calendar file for {e.get('id')})")

        if self.exists("map/testlayers.js") and self.exists("projects/index.html"):
            raw = self.read("map/testlayers.js")
            try:
                tl = json.JSONDecoder().raw_decode(raw.split("=", 1)[1].strip())[0]
            except (ValueError, IndexError) as e:
                self.err(f"map/testlayers.js: cannot parse ({e})")
                tl = None
            if tl:
                p = self.read("projects/index.html")
                for key, label in (("active", "Active projects"), ("operating", "Operating plants")):
                    for m in re.finditer(re.escape(label) + r" \((\d+)\)", p):
                        if int(m.group(1)) != len(tl.get(key, [])):
                            self.err(f"projects/index.html: '{label} ({m.group(1)})' but map data has {len(tl.get(key, []))}")
                self.projects_vs_map(tl, p)

    # 4b. /projects/ is static HTML next to the map data: every pin's row must
    # show the same stage, status line (+ location note) and sources as
    # map/testlayers.js (added 24 Nov 2026 after PR #23 left five rows behind)
    def projects_vs_map(self, tl, page):
        def a(u, n):
            return f'<a href="{html.escape(u)}" target="_blank" rel="noopener">{html.escape(n, quote=False)}</a>'
        rows = {}
        for m in PROJECT_ROW.finditer(page):
            name = html.unescape(re.sub(r"<[^>]+>", "", m.group(1)))  # name may link to its project page
            if name in rows:
                line = page.count("\n", 0, m.start()) + 1
                self.err(f"projects/index.html: duplicate row '{name}' (line {line}); each map pin needs exactly one row")
                continue
            rows[name] = m
        pins = tl.get("active", []) + tl.get("operating", [])
        names = set()
        for pin in pins:
            pid, name = pin.get("id", "?"), pin.get("name", "")
            names.add(name)
            m = rows.get(name)
            if not m:
                self.err(f"projects/index.html: no row for map pin {pid} '{name}' (map/testlayers.js)")
                continue
            stage = html.escape(pin.get("stage") or "", quote=False)
            if pin.get("status_open") and pin.get("status_label"):
                stage += ' <span class="open">' + html.escape(pin["status_label"], quote=False) + "</span>"
            status = html.escape(pin.get("status_line") or "", quote=False)
            if pin.get("location_note"):
                status += "<br><small>" + html.escape(pin["location_note"], quote=False) + "</small>"
            more = pin.get("sources") or []
            src = "Source: " + a(pin.get("source_url", ""), pin.get("source_name", ""))
            if more:
                src += (f"<details><summary>More sources ({len(more)})</summary><ul>"
                        + "".join("<li>" + a(x["url"], x["name"]) + "</li>" for x in more) + "</ul></details>")
            for field, shown, want in (("stage", m.group(2), stage), ("status line", m.group(4), status),
                                       ("sources", m.group(5), src)):
                if shown != want:
                    self.err(f"projects/index.html: {pid} '{name}': {field} differs from map/testlayers.js, "
                             + first_difference(shown, want))
        for name in rows:
            if name not in names:
                self.err(f"projects/index.html: row '{name}' has no pin in map/testlayers.js")

    # 5. map shows data, never offers it as a download
    def map_data(self):
        for rel in ("map/index.html", "projects/index.html"):
            if self.exists(rel) and "data.geojson" in self.read(rel):
                self.err(f"{rel}: still references data.geojson")
        if self.exists("map/data.js"):
            raw = self.read("map/data.js")
            try:
                json.JSONDecoder().raw_decode(raw.split("=", 1)[1].strip())
            except (ValueError, IndexError) as e:
                self.err(f"map/data.js: cannot parse ({e})")
        if self.exists("map/licences.js"):
            raw = self.read("map/licences.js")
            try:
                rows, _ = json.JSONDecoder().raw_decode(raw.split("=", 1)[1].strip())
            except (ValueError, IndexError) as e:
                self.err(f"map/licences.js: cannot parse ({e})")
            else:
                for r in rows:
                    for k in ("id", "name", "holder", "source_name", "source_url", "lat", "lon"):
                        if r.get(k) in (None, ""):
                            self.err(f"map/licences.js: {r.get('id') or r.get('name')}: missing {k}")

    # 6. internal links and assets point to files that exist
    def links(self):
        for rel in self.files():
            if not rel.endswith(".html") or rel.startswith(SKIP_TEXT_SCAN):
                continue
            p = Links()
            p.feed(self.read(rel))
            base = os.path.dirname(rel)
            for ref in p.refs:
                ref = html.unescape(ref).strip()
                if re.match(r"^([a-z][a-z0-9+.-]*:|#|//)", ref, re.I) or "${" in ref:
                    continue
                path = ref.split("#")[0].split("?")[0]
                if not path:
                    continue
                target = path.lstrip("/") if path.startswith("/") else os.path.normpath(os.path.join(base, path))
                if target in ("", "."):
                    target = "index.html"
                elif path.endswith("/") or os.path.isdir(os.path.join(self.root, target)):
                    target = target.rstrip("/") + "/index.html"
                if not self.exists(target):
                    self.err(f"{rel}: broken internal link {ref!r}")

    # 7. data files are well formed
    def data_files(self):
        for rel in self.files():
            if rel.endswith((".json", ".webmanifest")):
                try:
                    json.loads(self.read(rel))
                except ValueError as e:
                    self.err(f"{rel}: invalid JSON ({e})")
            elif rel.endswith(".ics"):
                s = self.read(rel)
                if not (s.lstrip().startswith("BEGIN:VCALENDAR") and "END:VCALENDAR" in s):
                    self.err(f"{rel}: not a valid calendar file")
        if not self.exists("CNAME") or self.read("CNAME").strip() != "spudsignal.com":
            self.err("CNAME must be spudsignal.com")

    # 8. the start page shows the latest issue and the current numbers
    def home(self):
        if not self.exists("index.html"):
            return
        s = self.read("index.html")
        if 'name="google-site-verification"' not in s:
            self.err("index.html: google-site-verification meta tag missing (Search Console needs it on the start page)")
        try:
            pages = home_update.stale(self.root)
        except (SystemExit, OSError, ValueError, KeyError) as e:
            self.err(f"index.html: start page and page heads cannot be derived from the site data ({e})")
            return
        for rel, (old, new) in pages.items():
            if new != old:
                what = "latest issue or a card number" if rel == "index.html" else "the number in the page head"
                self.err(f"{rel}: out of date ({what}); run python3 .github/scripts/home_update.py")

    # 8. freshness (added 5 Dec 2026): every map entry carries "checked" (ISO date of the
    # last comparison with its source). Warn when it is missing or older than 60 days
    # (active projects) or 120 days (operating plants, licences). Warning only, never an error.
    def freshness(self, today=None):
        import datetime as dt
        today = today or dt.date.today()
        def look(items, label, limit):
            missing, old = [], []
            for x in items:
                c = x.get("checked")
                try:
                    age = (today - dt.date.fromisoformat(c)).days if c else None
                except ValueError:
                    age = None
                if age is None:
                    missing.append(x.get("id", "?"))
                elif age > limit:
                    old.append(f"{x.get('id', '?')} ({c})")
            if missing:
                self.warnings.append(f"{label}: no 'checked' date: {', '.join(missing)}")
            if old:
                self.warnings.append(f"{label}: last checked more than {limit} days ago: {', '.join(old)}")
        if self.exists("map/testlayers.js"):
            raw = self.read("map/testlayers.js")
            try:
                tl = json.JSONDecoder().raw_decode(raw.split("=", 1)[1].strip())[0]
                look(tl.get("active", []), "map/testlayers.js active", 60)
                look(tl.get("operating", []), "map/testlayers.js operating", 120)
            except (ValueError, IndexError):
                pass
        if self.exists("map/licences.js"):
            raw = self.read("map/licences.js")
            try:
                look(json.JSONDecoder().raw_decode(raw.split("=", 1)[1].strip())[0], "map/licences.js", 120)
            except (ValueError, IndexError):
                pass

    def timeline(self):
        """The History time-lapse (analysis/) must match the Operating plants layer of the live map:
        every plant taken from the map ('mid') must still be there, at the same position.
        Map plants that are not in the time-lapse only give a warning (new plants are added
        to the time-lapse after their start year is checked)."""
        rel = "analysis/data.js"
        if not self.exists(rel):
            return
        try:
            tl = json.loads(self.read(rel).split("=", 1)[1].strip().rstrip(";"))
            ops = json.loads(self.read("map/testlayers.js").split("=", 1)[1].strip().rstrip(";"))["operating"]
        except (ValueError, KeyError, IndexError) as e:
            self.err(f"{rel}: cannot read time-lapse or map data ({e})")
            return
        by_id = {o["id"]: o for o in ops}
        used = set()
        for t in tl:
            mid = t.get("mid")
            if not mid:
                continue
            o = by_id.get(mid)
            if not o:
                self.err(f"{rel}: '{t.get('n')}' points to map plant {mid}, which is no longer on the map")
                continue
            used.add(mid)
            if abs(o["lat"] - t["lat"]) > 1e-6 or abs(o["lon"] - t["lon"]) > 1e-6:
                self.err(f"{rel}: '{t.get('n')}' is not at the same position as map plant {mid}")
        for cc in sorted({t.get("cc", "DE") for t in tl}):
            missing = [o["name"] for o in ops if o.get("country", "DE") == cc and o["id"] not in used]
            if missing:
                self.warnings.append(f"{rel}: {len(missing)} operating plant(s) in {cc} on the map but not in the time-lapse: " + "; ".join(missing))

    def pipeline(self):
        """The Pipeline tab (analysis/pipeline/) counts the map's active projects in the browser.
        Only its dated list (analysis/milestones.js) is kept by hand: each entry quotes the map's
        status line. The page hides an entry whose project left the active layer, whose status
        line changed or whose date passed, so those are only warnings: check the date again and
        update the entry. New 2027/2028 mentions on the map also warn until listed or skipped."""
        rel = "analysis/milestones.js"
        if not self.exists(rel):
            return
        try:
            raw = self.read(rel)
            dec = json.JSONDecoder()
            def var(name):
                k = raw.index(f"window.{name}=") + len(f"window.{name}=")
                return dec.raw_decode(raw[k:].lstrip())[0]
            ms = var("SS_PIPE")
            skip = var("SS_PIPE_SKIP")
            act = json.loads(self.read("map/testlayers.js").split("=", 1)[1].strip().rstrip(";"))["active"]
            by_id = {a["id"]: a for a in act}
        except (ValueError, KeyError, IndexError, TypeError) as e:
            self.err(f"{rel}: cannot read dated list or map data ({e})")
            return
        import datetime
        month = datetime.date.today().strftime("%Y-%m")
        seen = set()
        for e in ms:
            eid = e.get("id", "?")
            miss = [k for k in ("id", "k", "y", "o", "u", "w", "q") if k not in e]
            if miss:
                self.err(f"{rel}: entry {eid} has no " + ", ".join(miss))
                continue
            if e["k"] not in ("drill", "heat"):
                self.err(f"{rel}: entry {eid}: kind must be drill or heat")
            if e["y"] not in (2027, 2028):
                self.err(f"{rel}: entry {eid}: year must be 2027 or 2028 (the page covers these two)")
            if str(e["y"]) not in e["q"] or str(e["y"]) not in e["w"]:
                self.err(f"{rel}: entry {eid}: quote and label must both contain the year {e['y']}")
            if not re.fullmatch(r"\d{4}-\d{2}", str(e["u"])) or not str(e["u"]).startswith(str(e["y"])):
                self.err(f"{rel}: entry {eid}: u must be a month (YYYY-MM) in {e['y']}")
            if (eid, e["k"]) in seen:
                self.err(f"{rel}: entry {eid} ({e['k']}) listed twice")
            seen.add((eid, e["k"]))
            a = by_id.get(eid)
            if not a:
                self.warnings.append(f"{rel}: {eid} is no longer an active project on the map (hidden on the page)")
            elif e["q"] not in a.get("status_line", ""):
                self.warnings.append(f"{rel}: {eid} ({a.get('name')}): status line changed, quote not found (hidden on the page); check the date again")
            elif month > str(e["u"]):
                self.warnings.append(f"{rel}: {eid} ({a.get('name')}): date {e['w']} has passed (hidden on the page); check the status")
        listed = {e.get("id") for e in ms}
        for a in act:
            if re.search(r"\b202[78]\b", a.get("status_line", "")) and a["id"] not in listed and a["id"] not in skip:
                self.warnings.append(f"{rel}: {a['id']} ({a.get('name')}) mentions 2027 or 2028 but is neither listed nor skipped")

    # 11. Google: every sitemap address exists, points to itself, may be indexed
    def sitemap(self):
        if not self.exists("sitemap.xml"):
            self.err("sitemap.xml missing")
            return
        locs = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", self.read("sitemap.xml"))
        if len(locs) != len(set(locs)):
            self.err("sitemap.xml: same address listed twice")
        for loc in locs:
            if not loc.startswith("https://spudsignal.com/") or not loc.endswith("/"):
                self.err(f"sitemap.xml: {loc}: must start with https://spudsignal.com/ and end with /")
                continue
            rel = loc[len("https://spudsignal.com/"):] + "index.html"
            if not self.exists(rel):
                self.err(f"sitemap.xml: {loc}: page {rel} does not exist")
                continue
            head = self.read(rel).split("</head>", 1)[0]
            tag = re.search(r'<link\b[^>]*rel="canonical"[^>]*>', head)
            m = tag and re.search(r'href="([^"]+)"', tag.group(0))
            if not m or m.group(1) != loc:
                self.err(f"{rel}: canonical must be {loc} (is {m.group(1) if m else 'missing'})")
            robots = [t for t in re.findall(r"<meta\b[^>]*>", head) if re.search(r'name="(robots|googlebot)"', t, re.I)]
            if any("noindex" in t.lower() for t in robots):
                self.err(f"{rel}: in sitemap.xml but marked noindex")
            if 'name="description"' not in head:
                self.warnings.append(f"{rel}: no meta description (Google shows a random text snippet)")

    def run(self):
        for step in (self.forbidden_paths, self.placeholders, self.pages,
                     self.counts, self.map_data, self.links, self.data_files, self.home,
                     self.freshness, self.timeline, self.pipeline, self.sitemap):
            step()
        return self.errors


def selftest():
    """Proves the checks are not tied to today's numbers and do catch mistakes."""
    src = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    ok = True

    def copy():
        d = tempfile.mkdtemp()
        dst = os.path.join(d, "site")
        shutil.copytree(src, dst, ignore=shutil.ignore_patterns(".git"))
        return dst

    def edit(root, rel, fn):
        p = os.path.join(root, rel)
        with open(p, encoding="utf-8") as f:
            s = f.read()
        with open(p, "w", encoding="utf-8") as f:
            f.write(fn(s))

    def drop_libcard(s):
        # remove one Library entry and update every count consistently,
        # like a correct weekly build with one entry fewer would
        # pick an entry inside a country that has more entries, so no heading goes
        starts = [m.start() for m in re.finditer(r'<div class="libcard', s)]
        i, j = next((a, b) for a, b in zip(starts, starts[1:]) if "<h2" not in s[a:b])
        n = len(re.findall(r'class="libcard\b', s))
        s = s[:i] + s[j:]
        s = s.replace(f'id="ss-hcount">{n} entries<', f'id="ss-hcount">{n - 1} entries<')
        return re.sub(rf"\b{n} primary sources", f"{n - 1} primary sources", s)

    def drop_tender(root):
        tj = json.load(open(os.path.join(root, "tenders/tenders.json"), encoding="utf-8"))
        gone = tj["entries"].pop()
        json.dump(tj, open(os.path.join(root, "tenders/tenders.json"), "w", encoding="utf-8"))
        def fix(s):
            s = re.sub(r'<article class="card"[^>]*data-uid="%s".*?</article>' % gone["uid"], "", s, flags=re.S)
            m = re.search(r'(<script type="application/json" id="data">)(.*?)(</script>)', s, re.S)
            d = json.loads(m.group(2)); d["entries"] = [e for e in d["entries"] if e["uid"] != gone["uid"]]
            return s[:m.start(2)] + json.dumps(d) + s[m.end(2):]
        edit(root, "tenders/index.html", fix)

    def map_edit(root, fn):
        # edit map/testlayers.js like a weekly map delta would (JSON in, JSON out)
        def go(s):
            pre, body = s.split("=", 1)
            d, end = json.JSONDecoder().raw_decode(body.strip())
            fn(d)
            return pre + "=" + json.dumps(d, ensure_ascii=False) + body.strip()[end:]
        edit(root, "map/testlayers.js", go)

    def first_active(d):
        return d["active"][0]

    def add_source_both(root):
        # map gets one more source AND /projects/ row is updated the same way: consistent
        box = {}
        def fn(d):
            p = first_active(d); box["p"] = dict(p)
            p["sources"] = p["sources"] + [{"name": "Selftest source", "url": "https://example.org/selftest"}]
            box["n"] = p
        map_edit(root, fn)
        old, new = box["p"], box["n"]
        def fix(s):
            m = next(m for m in PROJECT_ROW.finditer(s) if html.unescape(re.sub(r"<[^>]+>", "", m.group(1))) == new["name"])
            cell = m.group(5)
            if old["sources"]:
                cell = cell.replace(f"More sources ({len(old['sources'])})", f"More sources ({len(new['sources'])})")
                cell = cell.replace("</ul></details>", '<li><a href="https://example.org/selftest" target="_blank" rel="noopener">Selftest source</a></li></ul></details>')
            else:
                cell += '<details><summary>More sources (1)</summary><ul><li><a href="https://example.org/selftest" target="_blank" rel="noopener">Selftest source</a></li></ul></details>'
            return s[:m.start(5)] + cell + s[m.end(5):]
        edit(root, "projects/index.html", fix)

    cases = [
        ("map source added and /projects/ row updated the same way: must PASS", add_source_both, False),
        ("map status line changed, /projects/ left behind: must FAIL",
         lambda r: map_edit(r, lambda d: first_active(d).update(status_line=first_active(d)["status_line"] + " Selftest.")), True),
        ("map source added, /projects/ left behind: must FAIL",
         lambda r: map_edit(r, lambda d: first_active(d).update(sources=first_active(d)["sources"] + [{"name": "x", "url": "https://example.org/x"}])), True),
        ("duplicate /projects/ row (same project twice, other stage): must FAIL",
         lambda r: edit(r, "projects/index.html", lambda s: (lambda m: s[:m.end()] + "\n" + m.group(0).replace("</td><td>In preparation</td>", "</td><td>In execution</td>", 1) + s[m.end():])(
             next(m for m in PROJECT_ROW.finditer(s) if "</td><td>In preparation</td>" in m.group(0)))), True),
        ("stage changed on /projects/ only: must FAIL",
         lambda r: edit(r, "projects/index.html", lambda s: s.replace("</td><td>In execution</td>", "</td><td>In preparation</td>", 1)), True),
        ("one Library entry and one tender fewer, counts updated: must PASS",
         lambda r: (edit(r, "library/index.html", drop_libcard), drop_tender(r), home_update.main([r])), False),
        ("one Library entry and one tender fewer, start page left behind: must FAIL",
         lambda r: (edit(r, "library/index.html", drop_libcard), drop_tender(r)), True),
        ("one Library entry fewer, header count left unchanged: must FAIL",
         lambda r: edit(r, "library/index.html", lambda s: re.sub(r'<div class="libcard.*?(?=<div class="libcard)', "", s, count=1, flags=re.S)), True),
        ("handoff/ folder added: must FAIL",
         lambda r: (os.makedirs(os.path.join(r, "handoff")), open(os.path.join(r, "handoff", "x.md"), "w").write("x")), True),
        ("'set at go-live' placeholder: must FAIL",
         lambda r: edit(r, "whats-new/index.html", lambda s: s.replace("</h1>", "</h1><p>set at go-live</p>", 1)), True),
        ("sitemap address with wrong canonical: must FAIL",
         lambda r: edit(r, "tenders/index.html", lambda s: s.replace('href="https://spudsignal.com/tenders/"', 'href="https://library.spudsignal.com/tenders/"', 1)), True),
        ("sitemap address pointing to a missing page: must FAIL",
         lambda r: edit(r, "sitemap.xml", lambda s: s.replace("</urlset>", "  <url><loc>https://spudsignal.com/does-not-exist/</loc></url>\n</urlset>")), True),
        ("start page robots meta (content before name) set to noindex: must FAIL",
         lambda r: edit(r, "index.html", lambda s: s.replace('content="index,follow" name="robots"', 'content="noindex,follow" name="robots"', 1)), True),
        ("Pipeline dated list: entry for 2029: must FAIL",
         lambda r: edit(r, "analysis/milestones.js", lambda s: s.replace('"y":2027', '"y":2029', 1)), True),
        ("Pipeline dated list: quote no longer in the status line: must PASS (warning only, page hides it)",
         lambda r: edit(r, "analysis/milestones.js", lambda s: s.replace("planned to start in Q1 2027", "planned to start in Q1 2027 selftest", 1)), False),
        ("map/data.geojson added: must FAIL",
         lambda r: open(os.path.join(r, "map", "data.geojson"), "w").write("{}"), True),
    ]
    base = Check(src).run()
    for name, mutate, expect_fail in cases:
        root = copy()
        mutate(root)
        errs = [e for e in Check(root).run() if e not in base]
        failed = bool(errs)
        good = failed == expect_fail
        ok &= good
        print(("ok   " if good else "FAIL ") + name + ("" if good else f" -> {errs or 'no error raised'}"))
        shutil.rmtree(os.path.dirname(root))
    return ok


def main():
    if "--selftest" in sys.argv:
        sys.exit(0 if selftest() else 1)
    root = sys.argv[1] if len(sys.argv) > 1 else "."
    chk = Check(root)
    errors = chk.run()
    for w in chk.warnings:
        print("WARNING " + w)
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::warning::{w}")
    for e in errors:
        print("ERROR " + e)
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::error::{e}")
    print(f"{len(errors)} problem(s) found" if errors else "All site checks passed")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()

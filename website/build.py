#!/usr/bin/env python3
"""Builds the VegvisAI website into public/ from content fragments.

Each page is a fragment in content/<lang>/<name>.html. The first line is a comment
with metadata: <!-- title: ... | description: ... -->. The layout (head, navigation,
footer, docs sidebar) is added here so every page shares it.

Usage: python3 build.py   (then: npx wrangler deploy)
"""
import datetime
import subprocess
import json
import re
from pathlib import Path

ROOT = Path(__file__).parent
CONTENT = ROOT / "content"
PUBLIC = ROOT / "public"
GITHUB = "https://github.com/vegvisai/vegvisai"
SITE_URL = "https://vegvis.ai"
TEST = ""  # the platform answers its own paths on the same address (src/index.js, step 14d)

LOCALES_DIR = ROOT.parent / "locales"
# The opening switch (step 14e): launch.json. Before opening, every page says noindex.
LAUNCHED = json.loads((ROOT.parent / "launch.json").read_text()).get("launched") is True

# name -> English path. Docs pages are listed in DOCS order for the sidebar.
EN_PATHS = {
    "home": "/", "why": "/why/", "direction": "/direction/", "ownership": "/ownership/", "privacy": "/privacy/", "press": "/press/", "support": "/support/", "changelog": "/changelog/", "contact": "/contact/",
    "directory": "/businesses/", "blog": "/blog/", "blog-helpers": "/blog/make-your-clients-ai-readable/", "blog-agents": "/blog/open-to-ai-agents/", "blog-community": "/blog/when-customers-build/", "docs": "/docs/", "get-started": "/docs/get-started/", "website": "/docs/ai-readable-website/", "files": "/docs/ai-files/",
    "add-to-website": "/docs/add-to-your-website/", "webmcp": "/docs/webmcp/", "agent-checkout": "/docs/agent-checkout/", "agent-payments": "/docs/agent-payments/", "agent-test": "/docs/test-with-ai-agents/", "agent-mandate": "/docs/agent-mandate/", "agent-rules": "/docs/rules-for-ai-agents/", "mcp": "/docs/mcp/", "developers": "/docs/developers/", "how-we-choose": "/docs/how-we-choose/",
}
DOCS = ["docs", "get-started", "add-to-website", "website", "files", "webmcp", "agent-checkout", "agent-payments", "agent-test", "agent-rules", "agent-mandate", "mcp", "developers", "how-we-choose"]

# Languages come from locales/<code>.json; a language is built when content/<site_dir>/ exists.
# Internally a language is keyed by its content folder (en, no, ...). Missing texts fall back to English.
import json  # noqa: E402

_locales = {p.stem: json.loads(p.read_text()) for p in sorted(LOCALES_DIR.glob("*.json"))}
_en_site = _locales["en"]["site"]
META = {d["_meta"]["site_dir"]: d["_meta"] for d in _locales.values() if (CONTENT / d["_meta"]["site_dir"]).is_dir()}
LANGS = ["en"] + sorted(l for l in META if l != "en")
T = {d["_meta"]["site_dir"]: {**_en_site, **d.get("site", {})} for d in _locales.values() if d["_meta"]["site_dir"] in META}
# A page's path in a language: the locale's own path, or its URL prefix plus the English path.
PAGES = {name: {l: META[l].get("paths", {}).get(name) or META[l]["url_prefix"] + en.lstrip("/") for l in LANGS} for name, en in EN_PATHS.items()}

GH_ICON = ('<svg class="gh" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>')


def mark() -> str:
    s = (PUBLIC / "brand" / "mark-dark.svg").read_text().strip()
    s = re.sub(r"<title>.*?</title>", "", s)
    return re.sub(r"^<svg[^>]*>", '<svg viewBox="0 0 64 64" aria-hidden="true">', s)


def read(lang: str, name: str):
    f = CONTENT / lang / f"{name}.html"
    if not f.exists():
        return None
    text = f.read_text()
    m = re.match(r"<!--\s*title:\s*(.*?)\s*\|\s*description:\s*(.*?)\s*-->\s*", text, re.S)
    if not m:
        raise SystemExit(f"{f}: missing metadata comment on the first line")
    return m.group(1), m.group(2), text[m.end():]


MONTHS = {"no": ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"],
          "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]}


def nice_date(iso: str, lang: str) -> str:
    y, m, d = (int(x) for x in iso.split("-"))
    return f"{d}. {MONTHS['no'][m - 1]} {y}" if lang == "no" else f"{d} {MONTHS['en'][m - 1]} {y}"


def lastmod(lang: str, name: str) -> str:
    """The last commit that touched the page's content file (today when it is not committed yet)."""
    f = CONTENT / lang / f"{name}.html"
    out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", str(f)], capture_output=True, text=True, cwd=ROOT).stdout.strip()
    return out or datetime.date.today().isoformat()


# Structured data, so AI assistants can tell who runs the site, what each page is and how current it is.
ORG = {"@type": "Organization", "@id": SITE_URL + "/#org", "name": "VegvisAI", "url": SITE_URL + "/",
       "logo": SITE_URL + "/brand/mark.svg", "email": "contact@vegvis.ai",
       "description": "Open guide that helps AI assistants find businesses, public services and parties. Never ranks; nothing can be bought.",
       "founder": {"@type": "Person", "name": "Espen Brathaug"}, "sameAs": [GITHUB]}
SITE = {"@type": "WebSite", "@id": SITE_URL + "/#website", "name": "VegvisAI", "url": SITE_URL + "/", "publisher": {"@id": SITE_URL + "/#org"}}
# Blog posts and the day they were published (the post files live in content/<lang>/<name>.html).
BLOG = {"blog-helpers": "2026-10-11", "blog-agents": "2026-10-21", "blog-community": "2026-12-04"}
PAGE_TYPES = {"why": "AboutPage", "direction": "AboutPage", "ownership": "AboutPage", "contact": "ContactPage"}
DATASETS = [
    ("businesses-no", "VegvisAI open index: businesses", "Businesses that registered themselves in the open guide and chose the open licence on their own domain. Domain and organisation, company or VAT number checked. Never ranked."),
    ("public-no", "VegvisAI open index: public services in Norway", "State agencies by topic and the websites of all 357 Norwegian municipalities. Links only."),
    ("parties-no", "VegvisAI open index: political parties in Norway", "Links to the parties' own pages and programmes, alphabetical, never ranked. Not complete yet."),
]


def structured_data(lang: str, name: str, title: str, description: str, modified: str, page_type: str = "") -> str:
    url = SITE_URL + PAGES[name][lang] if name in PAGES else SITE_URL + "/"
    page = {"@type": page_type or PAGE_TYPES.get(name, "WebPage"), "@id": url, "url": url, "name": title.split(" · ")[0],
            "description": description, "inLanguage": META[lang]["html_lang"], "dateModified": modified,
            "isPartOf": {"@id": SITE_URL + "/#website"}, "publisher": {"@id": SITE_URL + "/#org"}}
    if name in BLOG:
        page.update({"@type": "BlogPosting", "headline": page["name"], "datePublished": BLOG[name],
                     "author": {"@type": "Person", "name": "Espen Brathaug"}, "image": f"{SITE_URL}/brand/{'og-no' if lang == 'no' else 'og'}.png"})
    graph = [page] + ([ORG, SITE] if name == "home" else [])
    if name == "developers":
        graph += [{"@type": "Dataset", "name": n, "description": d, "url": f"{SITE_URL}/index/{k}.json", "isAccessibleForFree": True,
                   "license": "https://opendatacommons.org/licenses/odbl/1-0/", "creator": {"@id": SITE_URL + "/#org"},
                   "distribution": [{"@type": "DataDownload", "encodingFormat": "application/json", "contentUrl": f"{SITE_URL}/index/{k}.json"}]}
                  for k, n, d in DATASETS]
    data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False).replace("</", "<\\/")
    return f'<script type="application/ld+json">{data}</script>\n'


def docs_sidebar(lang: str, current: str) -> str:
    items = []
    for name in DOCS:
        page = read(lang, name)
        if not page:
            continue
        label = page[0].split(" · ")[0]
        here = ' aria-current="page"' if name == current else ""
        items.append(f'<li><a href="{PAGES[name][lang]}"{here}>{label}</a></li>')
    t = T[lang]
    return (f'<nav class="docnav" aria-label="{t["docs_nav"]}"><p class="eyebrow">{t["docs_nav"]}</p>'
            f'<ul>{"".join(items)}</ul>'
            f'<p><a class="ghlink" href="{GITHUB}">{GH_ICON}{t["on_github"]}</a></p></nav>')


def layout(lang: str, name: str, title: str, description: str, body: str) -> str:
    # Links to the other languages: the same page when it exists there, else that language's front page.
    others = "\n".join(
        f'<a href="{PAGES[name][l] if read(l, name) else PAGES["home"][l]}" hreflang="{META[l]["html_lang"]}" lang="{META[l]["html_lang"]}">{META[l]["name"]}</a>'
        for l in LANGS if l != lang)
    if name in DOCS:
        body = f'<div class="wrap docs">{docs_sidebar(lang, name)}<article class="prose">{body}</article></div>'
    alternates = "".join(
        f'<link rel="alternate" hreflang="{META[l]["html_lang"]}" href="{PAGES[name][l]}">'
        for l in LANGS if read(l, name))
    return shell(lang, title, description, body, alternates=alternates, others=others,
                 head_extra=structured_data(lang, name, title, description, lastmod(lang, name)),
                 url=SITE_URL + PAGES[name][lang], og_type="article" if name in BLOG else "website")


def shell(lang: str, title: str, description: str, body: str, *, alternates: str = "", others: str = "",
          head_extra: str = "", css: tuple = ("/styles.css",), icon: str = "/brand/favicon.svg", html_lang: str = "",
          url: str = "", og_type: str = "website") -> str:
    """The page frame shared by the website and the platform's tool pages (locales/build_locales.py)."""
    t = T[lang]
    home = PAGES["home"][lang]
    robots = "" if LAUNCHED else '<meta name="robots" content="noindex, nofollow">\n'
    styles = "\n".join(f'<link rel="stylesheet" href="{c}">' for c in css)
    preview = "" if LAUNCHED else f'<span class="preview">{t["preview"]}</span> {t["preview_text"]} '
    return f"""<!doctype html>
<html lang="{html_lang or META[lang]['html_lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{robots}<title>{title}</title>
<meta name="description" content="{description}">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="VegvisAI">
<meta property="og:title" content="{title.split(" · ")[0]}">
<meta property="og:description" content="{description}">
{f'<meta property="og:url" content="{url}">' + chr(10) if url else ""}<meta property="og:image" content="{SITE_URL}/brand/{"og-no" if lang == "no" else "og"}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="{"nb_NO" if lang == "no" else "en_GB"}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{icon}" type="image/svg+xml">
{alternates}{head_extra}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=IBM+Plex+Sans:wght@400;500&family=IBM+Plex+Mono:wght@500&display=swap">
{styles}
</head>
<body>
<a class="skip" href="#main">{t['skip']}</a>
<header class="top">
<div class="wrap">
<nav class="nav" aria-label="{t['menu']}">
<a class="brand" href="{home}" aria-label="VegvisAI">{mark()}<span aria-hidden="true">egvisAI<sup class="tm">™</sup></span></a>
<div class="links">
<a href="{home}#how">{t['how']}</a>
<a href="{PAGES['docs'][lang]}">{t['guides']}</a>
<a href="{PAGES['directory'][lang]}">{t['businesses']}</a>
<a href="{'/community/no/' if lang == 'no' else '/community/'}">{t['community']}</a>
{f'<a href="{PAGES["blog"][lang]}">{t["blog"]}</a>' + chr(10) if read(lang, "blog") else ""}
<a href="{PAGES['why'][lang]}">{t['why']}</a>
<a href="{PAGES['ownership'][lang]}">{t['owners']}</a>
<a class="ghlink" href="{GITHUB}">{GH_ICON}{t['github']}</a>
{others}
</div>
</nav>
<p class="eyebrow nameline">{t['nameline']}</p>
</div>
</header>
<main id="main">
{body}
</main>
<footer>
<div class="wrap row">
<p>{preview}{t['operator']}</p>
<p class="owner-note">{t['owner_note']} <a href="{PAGES['ownership'][lang]}">{t['owner_link']}</a></p>
<p><a href="{home}#how">{t['work_link']}</a> · <a href="{PAGES['why'][lang]}">{t['about_link']}</a> · <a href="{PAGES['contact'][lang]}">{t['contact_link']}</a></p>
<p><a class="ghlink" href="{GITHUB}">{GH_ICON}{t['github']}</a> ({t['github_note']}) · {t['licence']} · <a href="{PAGES['privacy'][lang]}">{t['privacy']}</a> · <a href="{PAGES['press'][lang]}">{t['press']}</a> · <a href="{PAGES['changelog'][lang]}">{t['changelog']}</a> · <a href="{PAGES['support'][lang]}">{t['support']}</a> · {others.replace(chr(10), " · ")}</p>
</div>
</footer>
</body>
</html>
"""


def main() -> None:
    built = 0
    for name, paths in PAGES.items():
        for lang, path in paths.items():
            page = read(lang, name)
            if not page:
                continue
            title, description, body = page
            if "{{POSTS}}" in body:
                posts = sorted(((BLOG[n], n) for n in BLOG if read(lang, n)), reverse=True)
                items = "".join(f'<li><a href="{PAGES[n][lang]}"><strong>{read(lang, n)[0].split(" · ")[0]}</strong></a><br><small style="color: var(--subtle)">{nice_date(d, lang)}</small><br>{read(lang, n)[1]}</li>' for d, n in posts)
                body = body.replace("{{POSTS}}", f'<ul class="posts">{items}</ul>' if items else "")
            body = body.replace("{{TEST}}", TEST).replace("{{GITHUB}}", GITHUB).replace("{{MARK}}", mark())
            out = PUBLIC / path.strip("/") / "index.html" if path != "/" else PUBLIC / "index.html"
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(layout(lang, name, title, description, body))
            built += 1
    # The website's half of the sitemap; /sitemap.xml (from the platform Worker) points to it.
    urls = "\n".join(f"<url><loc>{SITE_URL}{path}</loc><lastmod>{lastmod(lang, name)}</lastmod></url>" for name, paths in PAGES.items() if name != "directory" for lang, path in paths.items() if read(lang, name))
    (PUBLIC / "sitemap-site.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n')
    # The headers file follows the opening switch too.
    (PUBLIC / "_headers").write_text("/*\n" + ("" if LAUNCHED else "  X-Robots-Tag: noindex, nofollow\n") + "  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n")
    # The platform's tool pages use the same frame, so they get the same stylesheet and mark.
    shared = ROOT.parent / "testplattform" / "public" / "felles"
    for f in ("styles.css", "tools.css"):
        if (PUBLIC / f).exists():
            (shared / ("site.css" if f == "styles.css" else f)).write_text((PUBLIC / f).read_text())
    print(f"Built {built} pages into {PUBLIC}")


if __name__ == "__main__":
    main()

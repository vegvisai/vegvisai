// The community part (P65): unofficial integrations made by customers and developers, kept apart
// from the official index under /community/ (Espen 2026-11-26: same domain, clear separation).
// /community/ lists the businesses, /community/<domain>/ one business, /community/<domain>/<name>/
// one integration; /community/no/… is the same in Norwegian. The data is built from the listing
// files that builders add by pull request (community/). Every page carries the mark, and
// no page is indexed by search engines until the community part is opened.
import { LISTINGS, REMOVED, OPEN } from "./community-data.js";

// False until launch.json says community_open: the Worker then answers 404 on /community/.
export const COMMUNITY_OPEN = OPEN;

const PREFIXES = { "/community/no/": "nb", "/community/": "en" };
const HEADERS = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Robots-Tag": "noindex, nofollow" };
const REMOVE_TO = "contact@vegvis.ai";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fill = (text, values) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in values ? esc(values[k]) : m));

export function communityPrefix(pathname) {
  const p = pathname.endsWith("/") ? pathname : pathname + "/";
  return Object.keys(PREFIXES).find((k) => p.startsWith(k)) ?? null;
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const byDomain = (listings) => {
  const out = new Map();
  for (const l of listings) out.set(l.domain, [...(out.get(l.domain) ?? []), l]);
  return out;
};
const sourceUrl = (l) => `${l.repository}/tree/${l.commit}${l.path ? "/" + l.path : ""}`;

function frontHtml(t, prefix, listings, removed) {
  const groups = shuffle([...byDomain(listings)]);
  const list = groups.length
    ? `<ul class="posts">${groups.map(([domain, ls]) => `<li><a href="${prefix}${esc(domain)}/"><strong>${esc(ls[0].business)}</strong></a> <span class="mut">${esc(domain)} · ${fill(t.count, { n: ls.length })}</span></li>`).join("")}</ul>`
    : `<p>${esc(t.empty)}</p>`;
  const gone = removed.length
    ? `<h2>${esc(t.removedH2)}</h2><ul>${removed.map((r) => `<li>${fill(t.removedLine, r)}${r.repository ? ` <span class="mut">${esc(r.repository)}</span>` : ""}</li>`).join("")}</ul>`
    : "";
  return list + gone;
}

function forBusiness(t, l) {
  const subject = encodeURIComponent(fill(t.removeSubject, l).replace(/&amp;/g, "&"));
  return `<div class="note"><p><strong>${fill(t.forBusiness, l)}</strong> ${esc(t.forBusinessText)}</p>
<p><a class="btn" href="${esc(l.repository)}/issues" rel="noopener">${esc(t.contactBuilder)}</a> <a class="btn" href="mailto:${REMOVE_TO}?subject=${subject}">${esc(t.remove)}</a></p></div>`;
}

function businessHtml(t, prefix, ls) {
  const b = ls[0];
  const org = b.country === "NO" ? `<p class="mut">${esc(t.orgNumber)}: ${esc(b.org_number)} (<a href="https://data.brreg.no/enhetsregisteret/oppslag/enheter/${esc(b.org_number)}" rel="noopener">${esc(t.inRegister)}</a>)</p>` : "";
  return `<p><a href="${prefix}">← ${esc(t.back)}</a></p>
<p class="community-mark"><strong>${esc(t.mark)}</strong></p>
<h1>${fill(t.businessH1, b)}</h1>
${org}
<ul class="posts">${shuffle(ls).map((l) => `<li><a href="${prefix}${esc(l.domain)}/${esc(l.name)}/"><strong>${fill(t.mcpH1, { business: l.business, builder: l.builder.name })}</strong></a><br>${esc(l.description)}</li>`).join("")}</ul>
${forBusiness(t, b)}`;
}

// A hosted integration (on a VegvisAI server, for the phone): connect once in Claude, then step by
// step guides written by VegvisAI (Espen 2026-11-29: plain guides next to the builder's README;
// 2026-12-04: the computer first, the phone path kept) and what happens to the sign-in.
function hostedHtml(t, l, v) {
  const title = `${l.domain} (community)`;
  const claude = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(title)}&connectorUrl=${encodeURIComponent(l.hosted.url)}`;
  const steps = (h, list) => `<details><summary><strong>${esc(h)}</strong></summary><ol>${list.map((x) => `<li>${fill(x, v)}</li>`).join("")}</ol></details>`;
  return `<p>${esc(t.hostedIntro)}</p>
<p><a class="btn btn-blue" href="${esc(claude)}" rel="noopener">${esc(t.addClaude)}</a> <a href="${esc(l.hosted.url)}" rel="noopener">${esc(t.otherAis)}</a></p>
<p class="mut">${esc(t.testedIn)}</p>
<p class="mut">${esc(t.guideBy)}</p>
${steps(t.guideComputer, t.guideComputerSteps)}
${steps(t.guideAndroid, t.guideAndroidSteps)}
${steps(t.guideIphone, t.guideIphoneSteps)}
<h3>${esc(t.privacyH)}</h3>
<p>${fill(t.privacy, v)}</p>`;
}

function mcpHtml(t, prefix, l) {
  const v = { business: l.business, builder: l.builder.name, host: l.allowed_host, domain: l.domain };
  const row = (x) => `<li><code>${esc(x.name)}</code> <span class="mut">${esc(x.writes ? t.writesWord : t.reads)}</span><br>${esc(x.description)}</li>`;
  const writes = l.writes.length
    ? `<p>${esc(t.canWrite)}</p><ul>${l.writes.map((w) => `<li>${esc(w.what)}</li>`).join("")}</ul><p><strong>${fill(t.neverPays, v)}</strong></p>`
    : `<p>${esc(t.onlyReads)}</p>`;
  const computer = l.download
    ? `<p><a class="btn btn-blue" href="${esc(l.download.url)}" rel="noopener">${esc(t.download)}</a></p><p class="mut">${esc(t.downloadSha)}: <code>${esc(l.download.sha256)}</code></p>`
    : `<p>${esc(t.fromSource)} <a href="${esc(sourceUrl(l))}" rel="noopener">${esc(t.source)}</a></p>`;
  return `<p><a href="${prefix}${esc(l.domain)}/">← ${fill(t.backBusiness, v)}</a></p>
<p class="community-mark"><strong>${fill(t.label, v)}</strong></p>
<h1>${fill(t.mcpH1, v)}</h1>
<p>${esc(l.description)}</p>
<p><strong>${esc(t.builder)}:</strong> <a href="https://github.com/${esc(l.builder.github)}" rel="noopener">${esc(l.builder.name)}</a> · <strong>${esc(t.source)}:</strong> <a href="${esc(sourceUrl(l))}" rel="noopener">${esc(l.repository.replace("https://", ""))}</a> · <strong>${esc(t.version)}:</strong> ${esc(l.version)} (${esc(t.commit)} <code>${esc(l.commit.slice(0, 10))}</code>)</p>
<h2>${esc(t.can)}</h2>
<ul class="posts">${l.tools.map(row).join("")}</ul>
${writes}
<p>${fill(l.sign_in ? t.signIn : t.noSignIn, v)}</p>
<h2>${esc(t.use)}</h2>
${l.hosted ? hostedHtml(t, l, v) + `<h3>${esc(t.local)}</h3>` : `<h3>${esc(t.computer)}</h3>`}
${computer}
${l.hosted ? "" : `<h3>${esc(t.phone)}</h3>\n<p>${esc(t.phoneNotYet)}</p>`}
<h2>${esc(t.checked)}</h2>
<p>${fill(t.checkedLine, { date: l.checks.date, a: l.checks.passed[0], b: l.checks.passed[1] })} ${esc(t.pinned)}</p>
<p>${l.told_business ? fill(t.told, { ...v, date: l.told_business }) : fill(t.notTold, v)}</p>
<h2>${esc(t.usage)}</h2>
<p>${esc(t.usageNotYet)}</p>
${forBusiness(t, l)}`;
}

// Renders a community page from the built frame in public/community/ (texts from locales/).
export async function community(request, url, env, data = { listings: LISTINGS, removed: REMOVED }) {
  const prefix = communityPrefix(url.pathname);
  if (!url.pathname.endsWith("/")) return Response.redirect(url.origin + url.pathname + "/" + url.search, 301);
  const frame = await env.ASSETS.fetch(new Request(url.origin + prefix));
  if (!frame.ok) return frame;
  let html = await frame.text();
  const m = /<script type="application\/json" id="tekster">([\s\S]*?)<\/script>/.exec(html);
  const t = JSON.parse(m[1]);
  html = html.replace(m[0], "").replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, "")
    .replace(/<meta name="robots"[^>]*>\n?/, "").replace("</head>", '<meta name="robots" content="noindex, nofollow">\n</head>');
  const rest = url.pathname.slice(prefix.length).replace(/\/$/, "").toLowerCase();
  if (!rest) return new Response(html.replace("<!--ENTRIES-->", frontHtml(t, prefix, data.listings, data.removed)), { headers: HEADERS });

  const block = /<!--COMMUNITY-->[\s\S]*<!--\/COMMUNITY-->/;
  const [domain, name, extra] = rest.split("/");
  const ls = /^[a-z0-9.-]{1,253}$/.test(domain) ? data.listings.filter((l) => l.domain === domain) : [];
  const one = name === undefined ? null : ls.find((l) => l.name === name);
  if (!ls.length || extra !== undefined || (name !== undefined && !one)) {
    return new Response(html.replace(block, `<p><a href="${prefix}">← ${esc(t.back)}</a></p>\n<p>${esc(t.notFound)}</p>`), { status: 404, headers: HEADERS });
  }
  const v = one ? { business: one.business, builder: one.builder.name, description: one.description } : { business: ls[0].business };
  const title = fill(one ? t.mcpTitle : t.businessTitle, v), description = fill(one ? t.mcpDescription : t.businessDescription, v);
  html = html.replace(block, () => (one ? mcpHtml(t, prefix, one) : businessHtml(t, prefix, ls)))
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${description}">`)
    .replace(/<link rel="alternate"[^>]*>\n?/g, "");
  return new Response(html, { headers: HEADERS });
}

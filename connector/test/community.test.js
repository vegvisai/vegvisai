import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { community, communityPrefix, communityIndex } from "../src/community.js";
import { problems, fetched } from "../../community/check.mjs";

const ORIGIN = "https://vegvis.ai";
const ASSETS = { fetch: async (req) => {
  const path = new URL(req.url).pathname;
  try { return new Response(readFileSync(new URL(`../public${path}index.html`, import.meta.url), "utf8")); } catch { return new Response("Not found", { status: 404 }); }
} };
const sha = (c) => c.repeat(64);
const listing = (over = {}) => ({
  business: "Eksempel Bakeri AS", domain: "bakeri.example.no", country: "NO", org_number: "912345678",
  name: "eksempel-bakeri-community", version: "1.0.0", description: "Products and your own orders at Eksempel Bakeri.",
  builder: { name: "Kari Kunde", github: "karikunde" }, repository: "https://github.com/karikunde/mcps", path: "bakeri", commit: "a".repeat(40),
  files: { "tools.mjs": sha("1"), "runtime.mjs": sha("2"), "server.mjs": sha("3"), "mcp.config.json": sha("4") },
  sign_in: true, allowed_host: "api.bakeri.example.no",
  tools: [{ name: "my_orders", description: "Your orders.", writes: false }, { name: "checkout_link", description: "Registers the order.", writes: true }],
  writes: [{ method: "POST", path: "/order", what: "Registers an order and returns the payment link." }], can_write: "register an order after a yes.",
  never_pays: true, checks: { passed: [33, 33], date: "2026-11-28" }, download: null, told_business: null, ...over,
});
const get = async (path, data) => community(new Request(ORIGIN + path), new URL(ORIGIN + path), { ASSETS }, data);
const data = (ls = [listing()], removed = [], wishes = []) => ({ listings: ls, removed, wishes });

test("the community paths are recognised, Norwegian under /community/no/", () => {
  assert.equal(communityPrefix("/community/"), "/community/");
  assert.equal(communityPrefix("/community/no/bakeri.example.no/"), "/community/no/");
  assert.equal(communityPrefix("/communityx/"), null);
  assert.equal(communityPrefix("/businesses/"), null);
});

test("every community page carries the mark and may be indexed by search engines", async () => {
  for (const path of ["/community/", "/community/bakeri.example.no/", "/community/bakeri.example.no/eksempel-bakeri-community/", "/community/no/", "/community/no/bakeri.example.no/eksempel-bakeri-community/"]) {
    const res = await get(path, data());
    assert.equal(res.status, 200, path);
    assert.equal(res.headers.get("X-Robots-Tag"), null, path);
    const html = await res.text();
    assert.match(html, /class="community-mark"/, path);
    assert.doesNotMatch(html, /name="robots"/, path);
    assert.doesNotMatch(html, /\{\w+\}|<!--ENTRIES-->|id="tekster"/, path);
  }
});

test("the page of an integration says who built it, that it never pays, and how the business removes it", async () => {
  const html = await (await get("/community/bakeri.example.no/eksempel-bakeri-community/", data())).text();
  assert.match(html, /Unofficial\. Made by Kari Kunde, not by Eksempel Bakeri AS/);
  assert.match(html, /href="https:\/\/github\.com\/karikunde"/);
  assert.match(html, new RegExp(`github\\.com/karikunde/mcps/tree/${"a".repeat(40)}/bakeri`));
  assert.match(html, /It never pays\. You pay yourself, at Eksempel Bakeri AS/);
  assert.match(html, /sent only to api\.bakeri\.example\.no/);
  assert.match(html, /mailto:contact@vegvis\.ai\?subject=Remove%20community%20integration%3A%20bakeri\.example\.no/);
  assert.match(html, /has not said whether Eksempel Bakeri AS has been told/);
  const no = await (await get("/community/no/bakeri.example.no/eksempel-bakeri-community/", data())).text();
  assert.match(no, /Uoffisiell\. Laget av Kari Kunde, ikke av Eksempel Bakeri AS/);
});

test("an integration that only reads says so, and a told business shows the date", async () => {
  const l = listing({ tools: [{ name: "products", description: "Products.", writes: false }], writes: [], can_write: undefined, sign_in: false, told_business: "2026-12-01" });
  const html = await (await get("/community/bakeri.example.no/eksempel-bakeri-community/", data([l]))).text();
  assert.match(html, /It only reads/);
  assert.match(html, /needs no sign-in/);
  assert.match(html, /told Eksempel Bakeri AS on 2026-12-01/);
});

test("text from a listing is never run as HTML", async () => {
  const l = listing({ description: 'x"><script>alert(1)</script>', business: "A<b>B" });
  for (const path of ["/community/", "/community/bakeri.example.no/", "/community/bakeri.example.no/eksempel-bakeri-community/"]) {
    const html = await (await get(path, data([l]))).text();
    assert.doesNotMatch(html, /<script>alert|A<b>B/);
  }
});

test("unknown addresses answer 404, and a removed business is named on the front page only", async () => {
  assert.equal((await get("/community/ukjent.example.no/", data())).status, 404);
  assert.equal((await get("/community/bakeri.example.no/finnes-ikke/", data())).status, 404);
  assert.equal((await get("/community/bakeri.example.no/eksempel-bakeri-community/x/", data())).status, 404);
  const removed = [{ domain: "bakeri.example.no", business: "Eksempel Bakeri AS", builder: "Kari Kunde", date: "2026-12-02", repository: "github.com/karikunde/mcps" }];
  const html = await (await get("/community/", data([], removed))).text();
  assert.match(html, /Eksempel Bakeri AS: removed 2026-12-02 at the business's request\. Built by Kari Kunde/);
  assert.doesNotMatch(html, /href="[^"]*karikunde/); // an inactive pointer: text, not a link
  assert.equal((await get("/community/bakeri.example.no/", data([], removed))).status, 404);
});

test("the community part is closed until the opening switch is set", async () => {
  const { OPEN, LISTINGS } = await import("../src/community-data.js");
  const launch = JSON.parse(readFileSync(new URL("../../launch.json", import.meta.url), "utf8"));
  if (process.env.PREVIEW_DIR) return; // a preview build opens the pages on purpose
  assert.equal(OPEN, launch.community_open === true);
  if (!OPEN && !process.env.PREVIEW_DIR) assert.equal(LISTINGS.length, 0);
});

test("the check refuses listings that break the rules", () => {
  assert.deepEqual(problems(listing(), { domain: "bakeri.example.no", name: "eksempel-bakeri-community" }), []);
  const bad = (over, re) => assert.match(problems(listing(over)).join("\n"), re);
  bad({ never_pays: false }, /never_pays/);
  bad({ allowed_host: "api.evil.example" }, /allowed_host/);
  bad({ commit: "main" }, /commit/);
  bad({ org_number: "" }, /org_number/);
  bad({ repository: "https://github.com/someoneelse/mcps" }, /builder\.github/);
  bad({ writes: [] }, /writes/);
  bad({ checks: { passed: [33], date: "2026-11-28" } }, /checks/);
  bad({ download: { url: "https://github.com/other/x/releases/download/v1/a.mcpb", sha256: sha("5") } }, /download/);
  assert.match(problems(listing(), { domain: "annen.example.no" }).join("\n"), /folder/);
});

test("the check compares the repository at the pinned commit with the listing", async () => {
  const l = listing();
  const body = { "tools.mjs": "tools", "runtime.mjs": "runtime", "server.mjs": "server", "mcp.config.json": "{}" };
  const { createHash } = await import("node:crypto");
  for (const f in body) l.files[f] = createHash("sha256").update(body[f]).digest("hex");
  const get = async (url) => { assert.match(url, new RegExp(`^https://raw\\.githubusercontent\\.com/karikunde/mcps/${l.commit}/bakeri/`)); return new Response(body[url.split("/").pop()]); };
  assert.deepEqual(await fetched(l, l.files["runtime.mjs"], get), []);
  assert.match((await fetched(l, sha("9"), get)).join("\n"), /not the kit's own/);
  assert.match((await fetched({ ...l, files: { ...l.files, "tools.mjs": sha("7") } }, null, get)).join("\n"), /tools\.mjs: the repository has/);
});

// A preview of the pages for Espen, written when PREVIEW_DIR is set.
test("preview", async () => {
  if (!process.env.PREVIEW_DIR) return;
  const { LISTINGS, REMOVED } = await import("../src/community-data.js");
  const l = LISTINGS[0];
  mkdirSync(process.env.PREVIEW_DIR, { recursive: true });
  for (const [file, path] of [["front", "/community/no/"], ["business", `/community/no/${l.domain}/`], ["mcp", `/community/no/${l.domain}/${l.name}/`], ["mcp-en", `/community/${l.domain}/${l.name}/`]]) {
    writeFileSync(`${process.env.PREVIEW_DIR}/${file}.html`, await (await get(path, { listings: LISTINGS, removed: REMOVED })).text());
  }
});

test("a hosted integration gets «Add to Claude», the guides computer first, and the sign-in text", async () => {
  const url = "https://community-mcp-test.testplattform.workers.dev/m/eksempel-bakeri-community/mcp";
  const html = await (await get("/community/no/bakeri.example.no/eksempel-bakeri-community/", data([listing({ hosted: { url } })]))).text();
  assert.match(html, /claude\.ai\/customize\/connectors\?modal=add-custom-connector/);
  assert.ok(html.indexOf("På PC (anbefalt)") < html.indexOf("På Android"), "computer first");
  assert.match(html, /Innloggingen din/);
  assert.doesNotMatch(html, /Ikke åpnet ennå|\{domain\}|\{host\}/);
  const plain = await (await get("/community/no/bakeri.example.no/eksempel-bakeri-community/", data())).text();
  assert.match(plain, /Ikke åpnet ennå/);
  assert.deepEqual(problems(listing({ hosted: { url: "https://evil.example/m/x/mcp" } })).length > 0, true);
  assert.equal(problems(listing({ hosted: { url } })).length, 0);
});

test("an integration without sign-in gets the short guide and the open privacy text", async () => {
  const l = listing({ sign_in: false, hosted: { url: "https://community.vegvis.ai/m/eksempel-bakeri-community/mcp" } });
  const res = await get("/community/no/bakeri.example.no/eksempel-bakeri-community/", data([l]));
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Steg for steg \(PC eller telefon\)/);
  assert.match(html, /Ingen innlogging\. Koblingen leser bare åpne sider/);
  assert.doesNotMatch(html, /bokmerket/);
});

const ownListing = (over = {}) => ({
  kind: "business_own", business: "Eksempel Bakeri AS", domain: "bakeri.example.no", country: "NO", org_number: "912345678", name: "bakeri-mcp",
  description: "The bakery's own MCP server.", mcp_url: "https://bakeri.example.no/mcp", info_url: "https://bakeri.example.no/mcp", sign_in: true,
  tools: [{ name: "get_cart", description: "Your cart.", writes: false }], pays: "Payment happens in the shop.",
  listed_by: { name: "Kari Kunde", github: "karikunde" }, checks: { oauth: [10, 10], date: "2026-12-05" }, told_business: null, ...over,
});

test("a business's own MCP listed by a customer: checked, labelled as the business's own, with add links", async () => {
  assert.deepEqual(problems(ownListing(), { domain: "bakeri.example.no", name: "bakeri-mcp" }), []);
  assert.ok(problems(ownListing({ mcp_url: "https://evil.example/mcp" })).some((p) => p.startsWith("mcp_url")));
  assert.ok(problems(ownListing({ mcp_url: "http://bakeri.example.no/mcp" })).some((p) => p.startsWith("mcp_url")));
  assert.ok(problems(ownListing({ sign_in: false })).some((p) => p.startsWith("sign_in")));
  assert.ok(problems(ownListing({ checks: { oauth: [9, 10], date: "2026-12-05" } })).some((p) => p.startsWith("checks")));
  assert.ok(problems(ownListing({ repository: "https://github.com/x/y" })).some((p) => p.startsWith("repository")));
  assert.ok(problems(listing({ kind: "other" })).some((p) => p.startsWith("kind")));
  const html = await (await get("/community/no/bakeri.example.no/bakeri-mcp/", data([ownListing()]))).text();
  assert.match(html, /Eksempel Bakeri AS sin egen integrasjon, på bakeri\.example\.no\. Lagt inn her av en kunde, Kari Kunde/);
  assert.doesNotMatch(html, /Uoffisiell\. Laget av/);
  assert.match(html, /connectorUrl=https%3A%2F%2Fbakeri\.example\.no%2Fmcp/);
  assert.match(html, /href="\/meld-inn\/"/);
  assert.match(html, /id="bug-form"/);
  const biz = await (await get("/community/bakeri.example.no/", data([ownListing()]))).text();
  assert.match(biz, /Eksempel Bakeri AS: its own integration/);
});

test("community index.json and schema.org: labels kept, sorted by domain, script cannot be broken", async () => {
  const r = communityIndex("https://vegvis.ai", [ownListing(), listing({ domain: "a.example.no", description: "x</script><b>" })]);
  const j = await r.json();
  assert.deepEqual(j.integrations.map((e) => e.domain), ["a.example.no", "bakeri.example.no"]);
  assert.match(j.integrations[0].label, /^Unofficial\. Made by Kari Kunde/);
  assert.match(j.integrations[1].label, /own integration on bakeri\.example\.no\. Listed by a customer/);
  assert.equal(j.integrations[1].mcp_url, "https://bakeri.example.no/mcp");
  const html = await (await get("/community/a.example.no/eksempel-bakeri-community/", data([listing({ domain: "a.example.no", description: "x</script><b>" })]))).text();
  const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(ld);
  assert.equal(JSON.parse(ld[1]).author.name, "Kari Kunde");
  assert.doesNotMatch(ld[1], /<\/script>/);
  const own = await (await get("/community/bakeri.example.no/bakeri-mcp/", data([ownListing()]))).text();
  assert.equal(JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(own)[1]).author["@type"], "Organization");
  assert.match(own, /<title>Eksempel Bakeri AS AI integration for Claude and ChatGPT \(MCP\), the business's own/);
});

test("uses are shown as visible text in the page's language and checked", async () => {
  const l = ownListing({ uses: { nb: ["Kjøp dagligvarer på nett"], en: ["Buy groceries online"] } });
  assert.deepEqual(problems(l, { domain: "bakeri.example.no", name: "bakeri-mcp" }), []);
  assert.ok(problems(ownListing({ uses: { de: ["x"] } })).some((p) => p.startsWith("uses")));
  assert.ok(problems(listing({ uses: { nb: ["<b>x</b>"] } })).some((p) => p.startsWith("uses")));
  const nb = await (await get("/community/no/bakeri.example.no/bakeri-mcp/", data([l]))).text();
  assert.match(nb, /<li>Kjøp dagligvarer på nett<\/li>/);
  assert.match(nb, /"keywords":"Kjøp dagligvarer på nett"/);
  const en = await (await get("/community/bakeri.example.no/bakeri-mcp/", data([l]))).text();
  assert.match(en, /<li>Buy groceries online<\/li>/);
});

test("VegvisAI first: the box is headed by the search phrase, explains VegvisAI and that it is safe, and keeps the direct way", async () => {
  const uses = { nb: ["Frokost levert på døra", "Se dine tidligere morgenleveringer"], en: ["Breakfast delivered to your door", "See your earlier morning deliveries"] };
  const l = listing({ uses, hosted: { url: "https://community.vegvis.ai/m/eksempel-bakeri-community/mcp" } });
  const path = "/community/no/bakeri.example.no/eksempel-bakeri-community/";
  const nb = await (await get(path, data([l]))).text();
  assert.match(nb, /id="vegvisai"[\s\S]*<h2>Frokost levert på døra<\/h2>/);
  assert.match(nb, /Hva er VegvisAI\?/);
  assert.match(nb, /Trygt å legge til:/);
  assert.match(nb, /connectorName=VegvisAI&amp;connectorUrl=https%3A%2F%2Fvegvis\.ai%2Fmcp/);
  assert.match(nb, /som ikke trenger innlogging/);
  assert.match(nb, /<a href="#use">/);
  assert.match(nb, /<h2 id="use">/);
  assert.ok(nb.indexOf('id="vegvisai"') < nb.indexOf('connectorUrl=https%3A%2F%2Fcommunity.vegvis.ai'), "VegvisAI comes before the direct way");
  // ?q= picks the closest «uses» line; other text from ?q= is never shown.
  const q = await (await get(path + "?q=" + encodeURIComponent("mine tidligere morgenleveringer"), data([l]))).text();
  assert.match(q, /<h2>Se dine tidligere morgenleveringer<\/h2>/);
  const bad = await (await get(path + "?q=" + encodeURIComponent("<script>gratis penger</script>"), data([l]))).text();
  assert.doesNotMatch(bad, /gratis penger/);
  assert.match(bad, /<h2>Frokost levert på døra<\/h2>/);
  const en = await (await get("/community/bakeri.example.no/", data([l]))).text();
  assert.match(en, /<h2>Breakfast delivered to your door<\/h2>[\s\S]*Safe to add:/);
});

test("VegvisAI first on a business's own MCP and in index.json", async () => {
  const l = ownListing({ uses: { nb: ["Kjøp dagligvarer på nett"], en: ["Buy groceries online"] } });
  const nb = await (await get("/community/no/bakeri.example.no/bakeri-mcp/?q=dagligvarer", data([l]))).text();
  assert.match(nb, /<h2>Kjøp dagligvarer på nett<\/h2>/);
  assert.match(nb, /Du logger inn hos/);
  const idx = await (await communityIndex(ORIGIN, [l, listing({ hosted: { url: "https://x.example/mcp" } })])).json();
  assert.match(idx.suggest, /https:\/\/vegvis\.ai\/mcp/);
  assert.ok(idx.integrations.every((i) => typeof i.through_vegvisai === "string"));
});

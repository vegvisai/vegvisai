#!/usr/bin/env node
// Copies wishes and bug reports from vegvis.ai to GitHub issues (P65, Espen 2026-12-05), so people
// without a GitHub account can take part. Runs as a GitHub Action with the repository's own token:
// no GitHub key is kept on vegvis.ai. One issue per wished-for business (label mcp-request), each
// further wish a comment; one issue per bug report (label community-bug). Each wish carries a hidden
// marker with its id, so a run never copies the same wish twice.
// Usage: node tools/bots/wish-bot.mjs            (needs GITHUB_TOKEN and GITHUB_REPOSITORY)
//        DRY_RUN=1 node tools/bots/wish-bot.mjs  (prints what it would do)

const PLATFORM = (process.env.PLATFORM || "https://vegvis.ai").replace(/\/$/, "");
const REPO = process.env.GITHUB_REPOSITORY || "vegvisai/vegvisai";
const TOKEN = process.env.GITHUB_TOKEN;
const DRY = !!process.env.DRY_RUN;
const MAX_ACTIONS = 30; // per run; the rest waits for the next hour
const LABELS = {
  "mcp-request": { color: "0e8a16", description: "A wish for a community integration, sent on vegvis.ai" },
  "community-bug": { color: "d93f0b", description: "A fault in a community integration, reported on vegvis.ai" },
};

const markWish = (id) => `<!-- vegvis-wish:${id} -->`;
const markDomain = (d) => `<!-- vegvis-wish-domain:${d} -->`;

// The text is public and written by anyone: quote it, and stop it from mentioning people or linking issues.
export function quote(text) {
  return String(text).replace(/@/g, "@​").replace(/#(?=\d)/g, "#​").replace(/</g, "&lt;").split("\n").map((l) => `> ${l}`).join("\n");
}

const wishPage = (d) => `https://vegvis.ai/community/wishes/${d}/`;

function wishBlock(w) {
  return `${quote(w.text)}\n\n${w.created_at.slice(0, 10)} · ${w.lang === "nb" ? "Norwegian" : "English"}\n${markWish(w.id)}`;
}

// What to do, given the wishes from vegvis.ai and the issues (with their comments) already on GitHub.
export function plan(wishes, issues) {
  const seen = new Set();
  const byDomain = new Map();
  for (const i of issues) {
    for (const text of [i.body ?? "", ...(i.comments ?? [])]) for (const m of text.matchAll(/<!-- vegvis-wish:([\w-]+) -->/g)) seen.add(m[1]);
    const d = /<!-- vegvis-wish-domain:([a-z0-9.-]+) -->/.exec(i.body ?? "");
    if (d) byDomain.set(d[1], i.number);
  }
  const actions = [];
  for (const w of wishes) {
    if (seen.has(w.id)) continue;
    if (w.kind === "bug") {
      actions.push({ type: "issue", label: "community-bug", title: `Fault: ${w.listing}`,
        body: `Reported on vegvis.ai without a GitHub account. Written by a user, not checked by VegvisAI.\nIntegration: https://vegvis.ai/community/${w.listing}/\n\n${wishBlock(w)}` });
    } else if (byDomain.has(w.domain) || actions.some((a) => a.domain === w.domain)) {
      actions.push({ type: "comment", domain: w.domain, issue: byDomain.get(w.domain), body: `Another wish, sent on vegvis.ai:\n\n${wishBlock(w)}` });
    } else {
      actions.push({ type: "issue", label: "mcp-request", domain: w.domain, title: `Wish: an AI integration with ${w.domain}`,
        body: `A customer wished for an AI integration with ${w.domain} on vegvis.ai, without a GitHub account. Written by a customer, not by ${w.domain}, and not checked by VegvisAI.\nAll wishes for ${w.domain}: ${wishPage(w.domain)}\n\nWant to build it? See community/README.md and the kit in community/kit.\n${markDomain(w.domain)}\n\n${wishBlock(w)}` });
    }
  }
  return actions;
}

async function gh(path, { method = "GET", body } = {}) {
  const r = await fetch(`https://api.github.com${path}`, {
    method, body: body ? JSON.stringify(body) : undefined,
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "vegvisai-wish-bot", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!r.ok && !(method === "POST" && path.endsWith("/labels") && r.status === 422)) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

async function issuesWithComments() {
  const out = [];
  for (const label of Object.keys(LABELS)) {
    for (let page = 1; ; page++) {
      const list = await gh(`/repos/${REPO}/issues?state=all&labels=${label}&per_page=100&page=${page}`);
      for (const i of list) {
        const comments = i.comments ? (await gh(`/repos/${REPO}/issues/${i.number}/comments?per_page=100`)).map((c) => c.body) : [];
        out.push({ number: i.number, body: i.body, comments });
      }
      if (list.length < 100) break;
    }
  }
  return out;
}

async function main() {
  const r = await fetch(`${PLATFORM}/api/community/wishes.json`, { headers: { "User-Agent": "vegvisai-wish-bot" } });
  if (!r.ok) throw new Error(`wishes.json: ${r.status}`);
  const { wishes } = await r.json();
  if (!TOKEN && !DRY) throw new Error("GITHUB_TOKEN is missing.");
  const issues = TOKEN ? await issuesWithComments() : [];
  const actions = plan(wishes, issues).slice(0, MAX_ACTIONS);
  console.log(`${wishes.length} wishes on vegvis.ai, ${issues.length} issues on GitHub, ${actions.length} to copy.`);
  if (DRY) { for (const a of actions) console.log(a.type, a.title ?? `#${a.issue ?? "(new)"} ${a.domain}`); return; }
  for (const [name, l] of Object.entries(LABELS)) await gh(`/repos/${REPO}/labels`, { method: "POST", body: { name, ...l } });
  const created = new Map();
  for (const a of actions) {
    if (a.type === "issue") {
      const i = await gh(`/repos/${REPO}/issues`, { method: "POST", body: { title: a.title, body: a.body, labels: [a.label] } });
      if (a.domain) created.set(a.domain, i.number);
      console.log(`Issue #${i.number}: ${a.title}`);
    } else {
      const n = a.issue ?? created.get(a.domain);
      await gh(`/repos/${REPO}/issues/${n}/comments`, { method: "POST", body: { body: a.body } });
      console.log(`Comment on #${n} (${a.domain})`);
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });

// Checks one community MCP listing file (community/mcps/<domain>/<name>.json).
// Used three ways: by the builder before the pull request, by the check on the
// pull request, and by the build that makes the pages. No dependencies.
//
//   node check.mjs <file> [--fetch]
//
// --fetch also reads the builder's repository at the pinned commit and compares
// every file's sha256 with the listing, and runtime.mjs with the kit's own.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { pathToFileURL } from "node:url";

export const KIT_FILES = ["tools.mjs", "runtime.mjs", "server.mjs", "mcp.config.json"];
const SHA = /^[0-9a-f]{64}$/;
const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max && !/[<>\u0000-\u001f]/.test(v);

/** A list of problems; empty means the listing is in order. where = { domain, name } from the file's path. */
export function problems(l, where = {}) {
  const out = [];
  const need = (ok, msg) => ok || out.push(msg);
  need(l && typeof l === "object", "The file is not a JSON object.");
  if (out.length) return out;
  need(text(l.business, 80), "business: the business's name, at most 80 characters.");
  need(/^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,}$/.test(l.domain || ""), "domain: the business's own domain, lower case.");
  need(/^[A-Z]{2}$/.test(l.country || ""), "country: two letters, for example NO.");
  if (l.country === "NO") need(/^\d{9}$/.test(l.org_number || ""), "org_number: nine digits from Brønnøysund (required for Norway).");
  need(/^[a-z0-9-]{3,60}$/.test(l.name || ""), "name: lower case letters, digits and hyphens.");
  need(/^\d+\.\d+\.\d+$/.test(l.version || ""), "version: three numbers, for example 1.0.0.");
  need(text(l.description, 400), "description: what it does, at most 400 characters.");
  need(text(l.builder?.name, 80), "builder.name: your own name.");
  need(/^[A-Za-z0-9-]{1,39}$/.test(l.builder?.github || ""), "builder.github: your GitHub user name.");
  const repo = /^https:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})$/.exec(l.repository || "");
  need(repo, "repository: https://github.com/<user>/<repository>.");
  if (repo && l.builder?.github) need(repo[1].toLowerCase() === l.builder.github.toLowerCase(), "repository: must belong to builder.github.");
  need(/^[A-Za-z0-9._/-]{0,100}$/.test(l.path ?? "") && !String(l.path).includes(".."), "path: the folder inside the repository.");
  need(/^[0-9a-f]{40}$/.test(l.commit || ""), "commit: the full commit (40 characters). A branch or tag can change; a commit cannot.");
  for (const f of KIT_FILES) need(SHA.test(l.files?.[f] || ""), `files.${f}: sha256 of the file at that commit.`);
  need(typeof l.sign_in === "boolean", "sign_in: true or false.");
  need(/^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,}$/.test(l.allowed_host || ""), "allowed_host: the one host the MCP calls.");
  if (l.domain && l.allowed_host) need(l.allowed_host === l.domain || l.allowed_host.endsWith("." + l.domain), "allowed_host: must be on the business's own domain.");
  need(Array.isArray(l.tools) && l.tools.length > 0 && l.tools.length <= 40 && l.tools.every((t) => /^[a-z0-9_]{1,60}$/.test(t.name || "") && text(t.description, 600) && typeof t.writes === "boolean"), "tools: name, description and writes for every tool.");
  need(Array.isArray(l.writes) && l.writes.every((w) => /^(POST|PUT|PATCH|DELETE)$/.test(w.method || "") && text(w.path, 200) && text(w.what, 300)), "writes: method, path and what for every write (an empty list when it only reads).");
  if (Array.isArray(l.tools) && Array.isArray(l.writes)) {
    const writing = l.tools.some((t) => t.writes);
    need(writing === l.writes.length > 0, "writes: a tool is marked as writing only when writes are listed, and the other way round.");
    if (writing) need(text(l.can_write, 400), "can_write: one sentence on what it can change.");
  }
  need(l.never_pays === true, "never_pays: must be true. A listed MCP never pays.");
  need(Array.isArray(l.checks?.passed) && l.checks.passed.length === 2 && l.checks.passed.every((n) => Number.isInteger(n) && n > 0) && /^\d{4}-\d{2}-\d{2}$/.test(l.checks?.date || ""), "checks: the builder's test must have passed both ways (two counts and a date).");
  if (l.download != null) need(/^https:\/\/github\.com\/[^\s<>"]+\.mcpb$/.test(l.download.url || "") && SHA.test(l.download.sha256 || "") && (!repo || l.download.url.startsWith(l.repository + "/releases/download/")), "download: a .mcpb in a release of the same repository, with its sha256.");
  if (l.hosted != null) need(/^https:\/\/(community\.vegvis\.ai|community-mcp-test\.testplattform\.workers\.dev)\/m\/[a-z0-9-]+\/mcp$/.test(l.hosted?.url || "") && l.hosted.url.includes(`/m/${l.name}/mcp`), "hosted: the address of this MCP on the VegvisAI server (https, /m/<name>/mcp), or null.");
  need(l.told_business == null || /^\d{4}-\d{2}-\d{2}$/.test(l.told_business), "told_business: the date you told the business, or null.");
  if (where.domain) need(l.domain === where.domain, `The folder is ${where.domain}, the file says ${l.domain}.`);
  if (where.name) need(l.name === where.name, `The file is ${where.name}.json, it says ${l.name}.`);
  return out;
}

// Earlier versions of the kit's runtime.mjs that listings may still be pinned to (unchanged copies only).
export const KIT_RUNTIME_EARLIER = [
  "8d79c44b8580ce6bef4372313858c12fce0b57653134fda9d979c8046df852f6", // until 2026-12-05 (before as: "text")
];

/** Reads the builder's repository at the pinned commit and compares it with the listing. */
export async function fetched(l, kitRuntimeSha, get = fetch) {
  const out = [];
  const [, user, repo] = /github\.com\/([^/]+)\/([^/]+)$/.exec(l.repository);
  for (const f of KIT_FILES) {
    const url = `https://raw.githubusercontent.com/${user}/${repo}/${l.commit}/${l.path ? l.path + "/" : ""}${f}`;
    const res = await get(url, { redirect: "error" });
    if (!res.ok) { out.push(`${f}: not found at the commit (${res.status}). Is the repository public?`); continue; }
    const sha = createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("hex");
    if (sha !== l.files[f]) out.push(`${f}: the repository has ${sha.slice(0, 12)}, the listing says ${l.files[f].slice(0, 12)}.`);
    if (f === "runtime.mjs" && kitRuntimeSha && sha !== kitRuntimeSha && !KIT_RUNTIME_EARLIER.includes(sha)) out.push("runtime.mjs: not the kit's own, unchanged runtime.");
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const file = process.argv[2];
  const l = JSON.parse(await readFile(file, "utf8"));
  let bad = problems(l, { domain: basename(dirname(file)), name: basename(file, ".json") });
  if (!bad.length && process.argv.includes("--fetch")) {
    // The kit sits beside this file in the public repository (community/kit) and one level up here.
    const sha = (rel) => readFile(new URL(rel, import.meta.url)).then((b) => createHash("sha256").update(b).digest("hex")).catch(() => null);
    const kitSha = (await sha("./kit/runtime.mjs")) ?? (await sha("kit/runtime.mjs"));
    if (!kitSha) { console.error("The kit's runtime.mjs was not found next to check.mjs."); process.exit(1); }
    bad = await fetched(l, kitSha);
  }
  if (bad.length) { console.error(`${file}: ${bad.length} problem(s)\n- ` + bad.join("\n- ")); process.exit(1); }
  console.log(`${file}: in order.`);
}

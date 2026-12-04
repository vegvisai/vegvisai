#!/usr/bin/env node
// VegvisAI community MCP kit: the listing file for the pull request.
//
//   node kit/listing.mjs <folder of your MCP> --repo https://github.com/<you>/<repository> --path <folder in it>
//        --commit <full commit> --country NO --org <organisation number> [--told YYYY-MM-DD] [--release]
//
// Prints community/mcps/<domain>/<name>.json. Run pack.mjs first: the listing
// takes its numbers from the report. --release adds the .mcpb of the release
// tagged <name>-<version> in your repository.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const DIR = resolve(args[0] || ".");
const c = JSON.parse(readFileSync(join(DIR, "mcp.config.json"), "utf8"));
const sha = (f) => createHash("sha256").update(readFileSync(join(DIR, f))).digest("hex");
const report = readFileSync(join(DIR, "dist", `REPORT-${c.version}.md`), "utf8");
const passed = [...report.matchAll(/All (\d+) checks passed\./g)].map((m) => Number(m[1]));
// The tools as the MCP itself gives them to an AI (loading tools.mjs makes no network call).
const { tools: loaded } = await import(pathToFileURL(join(DIR, "tools.mjs")).href);
const tools = Object.entries(loaded).map(([name, t]) => ({ name, description: String(t.description).replace(/\s+/g, " ").trim().slice(0, 600), writes: Boolean(t.writes) }));
const repo = opt("--repo") || "";
const bundle = `${c.name}-${c.version}.mcpb`;
const listing = {
  business: c.business,
  domain: c.domain,
  country: opt("--country") || "NO",
  org_number: opt("--org") || "",
  name: c.name,
  version: c.version,
  description: c.description,
  builder: { name: c.builder, github: /github\.com\/([^/]+)/.exec(repo)?.[1] || "" },
  repository: repo,
  path: opt("--path") || "",
  commit: opt("--commit") || "",
  files: Object.fromEntries(["tools.mjs", "runtime.mjs", "server.mjs", "mcp.config.json"].map((f) => [f, sha(f)])),
  sign_in: Boolean(c.sign_in),
  allowed_host: c.allowed_host,
  tools,
  writes: (c.writes || []).map(({ method, path, what }) => ({ method, path, what })),
  ...(c.can_write ? { can_write: c.can_write } : {}),
  never_pays: true,
  checks: { passed, date: report.match(/Packed (\d{4}-\d{2}-\d{2})/)?.[1] },
  download: args.includes("--release") ? { url: `${repo}/releases/download/${c.name}-${c.version}/${bundle}`, sha256: sha(join("dist", bundle)) } : null,
  told_business: opt("--told") || null,
};
console.log(JSON.stringify(listing, null, 2));

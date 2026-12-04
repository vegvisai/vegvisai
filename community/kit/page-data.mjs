#!/usr/bin/env node
// The data for one community MCP's page on vegvis.ai, its WebMCP tools and the
// connector, made from mcp.config.json and the latest report in dist/.
// One source, so the page, the browser agent and the chat AI say the same thing.
//
// Run:  node community/kit/page-data.mjs <mcp-folder>   (prints JSON)
//
// Never includes a sign-in. Only the text that tells the user where to find it.

import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const DIR = resolve(process.argv[2] || ".");
const config = JSON.parse(readFileSync(join(DIR, "mcp.config.json"), "utf8"));
const bundle = `${config.name}-${config.version}.mcpb`;
const sha = createHash("sha256").update(readFileSync(join(DIR, "dist", bundle))).digest("hex");
const toolsSha = createHash("sha256").update(readFileSync(join(DIR, "tools.mjs"))).digest("hex");
const report = readFileSync(join(DIR, "dist", `REPORT-${config.version}.md`), "utf8");
const passed = [...report.matchAll(/All (\d+) checks passed\./g)].map((m) => Number(m[1]));
const checked = report.match(/Checked (\d{4}-\d{2}-\d{2})/)?.[1] || report.match(/Packed (\d{4}-\d{2}-\d{2})/)?.[1];

const tools = [...readFileSync(join(DIR, "tools.mjs"), "utf8").matchAll(/^  (\w+): \{\n\s+description:\s*\n?\s*[`"](.+?)[`"],?$/gms)]
  .map((m) => ({ name: m[1], description: m[2].replace(/\$\{config\.business\}/g, config.business) }));

const data = {
  name: config.name,
  version: config.version,
  business: config.business,
  domain: config.domain,
  category: passed.length === 2 ? "community checked" : "community not checked",
  label:
    `Unofficial. Made by the community, not by ${config.business}. ` +
    (config.sign_in ? `Uses your own sign-in with ${config.business} and runs on your own machine. ` : "Runs on your own machine. ") +
    `Checked ${checked}, version ${config.version} (sha256 ${toolsSha.slice(0, 8)}): in our test with a made-up sign-in, the sign-in was sent only to ${config.allowed_host}. ` +
    "This does not prove what other versions do.",
  description: config.description,
  builder: config.builder,
  source: config.source,
  tools,
  devices: { computer: ["Claude Desktop (macOS, Windows, Linux)"], phone: [] },
  download: { file: bundle, path: `/community/${config.name}/${bundle}`, sha256: sha },
  checks: { passed, date: checked },
  sign_in: config.sign_in
    ? { needed: true, title: config.sign_in.title, how_to: config.sign_in.how_to, typed_in: "Claude Desktop's settings for the extension, never a chat or a web page" }
    : { needed: false },
  order_and_pay: `On ${config.domain}`,
};
console.log(JSON.stringify(data, null, 2));

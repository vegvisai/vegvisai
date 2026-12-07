#!/usr/bin/env node
// Pack a community MCP made with the kit into one file for Claude Desktop (.mcpb),
// after the builder's test has passed both ways.
//
// Run:  node community/kit/pack.mjs <mcp-folder>
// Writes <mcp-folder>/dist/<name>-<version>.mcpb and <mcp-folder>/dist/REPORT-<version>.md.
// The report is what the builder attaches to the pull request.

import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = dirname(fileURLToPath(import.meta.url));
const MCPB = "@anthropic-ai/mcpb@2.1.2"; // locked version (rule 6)
const DIR = resolve(process.argv[2] || ".");
const config = JSON.parse(readFileSync(join(DIR, "mcp.config.json"), "utf8"));
const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");

// 1. The builder's test, with the key from a file and from settings. Both must pass.
const runs = ["", "--env"].map((mode) => {
  const r = spawnSync(process.execPath, [join(KIT, "test", "builder-test.mjs"), DIR, ...(mode ? [mode] : [])], { encoding: "utf8" });
  return { mode: mode || "file", ok: r.status === 0, out: r.stdout };
});
for (const r of runs) process.stdout.write(r.out);
if (runs.some((r) => !r.ok)) {
  console.error("Not packed: the developer's test failed.");
  process.exit(1);
}

// 2. The manifest, made from mcp.config.json so every community MCP looks the same.
const shortSha = sha(join(DIR, "tools.mjs")).slice(0, 8);
const today = new Date().toISOString().slice(0, 10);
const label =
  `Unofficial. Made by the community, not by ${config.business}. ` +
  (config.sign_in ? `Uses your own sign-in with ${config.business} and runs on your own machine. ` : "Runs on your own machine. ") +
  `Checked ${today}, version ${config.version} (sha256 ${shortSha}): in our test with a made-up sign-in, the sign-in was sent only to ${config.allowed_host}. ` +
  "This does not prove what other versions do.";
const manifest = {
  manifest_version: "0.2",
  name: config.name,
  display_name: `Unofficial MCP for ${config.domain} (community)`,
  version: config.version,
  description: `Unofficial. Made by the community, not by ${config.business}. ${config.description}`,
  long_description:
    `${label} ${config.business} has not approved this tool; using it may break its terms, and the risk is yours. ` +
    (config.sign_in ? "Your sign-in gives full access to your account: never paste it into a chat or show it in a screenshot. " : "") +
    (config.can_write ? `It never pays. It can ${config.can_write}` : `Ordering and payment happen on ${config.domain}.`),
  author: { name: config.builder || "community developer" },
  ...(config.source?.startsWith("https://") ? { repository: { type: "git", url: config.source } } : {}),
  server: {
    type: "node",
    entry_point: "server/server.mjs",
    mcp_config: {
      command: "node",
      args: ["${__dirname}/server/server.mjs"],
      env: config.sign_in ? { [config.sign_in.env]: "${user_config.sign_in}" } : {},
    },
  },
  ...(config.sign_in
    ? {
        user_config: {
          sign_in: {
            type: "string",
            title: config.sign_in.title || `${config.business} sign-in`,
            description: `${config.sign_in.how_to} Claude Desktop keeps it as a protected setting (in the system's key store on macOS and Windows), and it is sent only to ${config.allowed_host}.`,
            sensitive: true,
            required: false,
          },
        },
      }
    : {}),
  compatibility: { platforms: ["darwin", "win32", "linux"], runtimes: { node: ">=22.0.0" } },
  license: "Apache-2.0",
};

// 3. Pack with the locked mcpb version.
const build = mkdtempSync(join(tmpdir(), "mcpb-"));
mkdirSync(join(build, "server"));
writeFileSync(join(build, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
for (const f of ["server.mjs", "runtime.mjs", "tools.mjs", "mcp.config.json"]) copyFileSync(join(DIR, f), join(build, "server", f));
mkdirSync(join(DIR, "dist"), { recursive: true });
const out = join(DIR, "dist", `${config.name}-${config.version}.mcpb`);
execFileSync("npx", ["-y", MCPB, "validate", join(build, "manifest.json")], { stdio: "inherit" });
execFileSync("npx", ["-y", MCPB, "pack", build, out], { stdio: "inherit" });
rmSync(build, { recursive: true, force: true });

// 4. The report for the pull request.
const report = [
  `# ${config.name} ${config.version}`,
  "",
  `Packed ${today} with the VegvisAI community MCP kit and ${MCPB}.`,
  "",
  "| File | sha256 |",
  "| --- | --- |",
  `| \`dist/${config.name}-${config.version}.mcpb\` | \`${sha(out)}\` |`,
  ...["tools.mjs", "runtime.mjs", "server.mjs", "mcp.config.json"].map((f) => `| \`${f}\` | \`${sha(join(DIR, f))}\` |`),
  "",
  `Label: «${label}»`,
  "",
  ...runs.map((r) => `## Developer's test, sign-in from ${r.mode === "file" ? "file" : "settings"}\n\n${r.out}`),
].join("\n");
writeFileSync(join(DIR, "dist", `REPORT-${config.version}.md`), report + "\n");
console.log(`\nPacked: ${out}\nsha256: ${sha(out)}\nReport: ${join(DIR, "dist", `REPORT-${config.version}.md`)}`);

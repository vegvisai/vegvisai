# VegvisAI community MCP kit

Build an unofficial MCP for a business, so ordinary people can use it from their own AI without a terminal. Every MCP made with this kit installs the same way (one file for Claude Desktop), asks for the sign-in the same way (a field in the settings, kept in the system's key store), and is tested the same way.

Private draft. Not published, not synced to GitHub. The rules behind it are in `06-plan/community-mcp.md` (level B, rules 1–10).

## What you write and what you get

| File | Who writes it | What it is |
| --- | --- | --- |
| `tools.mjs` | You | The tools. The only code you write |
| `mcp.config.json` | You | Business, domain, the one host you call, the sign-in, and the test calls |
| `runtime.mjs` | The kit, copied unchanged (sha256 `8d79c44b8580ce6bef4372313858c12fce0b57653134fda9d979c8046df852f6`) | Network lock to one host, sign-in from settings or file, label, protocol |
| `server.mjs` | The kit, copied unchanged | Three lines that start it |

## Five steps

1. Copy `template/` to a new folder and copy `runtime.mjs` into it.
2. Fill in `mcp.config.json`: `allowed_host` must be on the business's own `domain`. List every tool under `tests`, with arguments that work without a sign-in for the open tools.
3. Write `tools.mjs`. Reach the network only with `api()`. Build every answer from an allow-list of fields (rule 7). Compute sums with `sum()` (rule 8). Read only by default; link to the business's page for ordering and paying. A write is refused unless `mcp.config.json` lists it under `writes` (method, exact path, what it does) with a `can_write` sentence for the AI; mark the tool `writes: true`, never pay, and let a writing tool take only a `ticket()` from a reading tool, so it does exactly what the user saw (from 2026-11-28).
4. Test: `node community/kit/test/builder-test.mjs <folder>` and the same with `--env`.
5. Pack: `node community/kit/pack.mjs <folder>`. It runs the test both ways, makes the manifest from your config, packs `dist/<name>-<version>.mcpb` with a locked `@anthropic-ai/mcpb`, and writes `dist/REPORT-<version>.md` for the pull request.
6. Tell the business: `node community/kit/letter.mjs <folder>` writes `dist/letter-to-the-business.md`, a draft in English and Norwegian filled in from your config (sign-in or not, what it can write, that it never pays, how to have it removed). Whether you send it is up to you. Nothing is sent by the script.
7. List it: `node community/kit/listing.mjs <folder> --repo … --commit …` prints the listing file for the pull request (see `community/README.md`).

## What the test checks (33 checks on the Morgenlevering example)

- The kit's `runtime.mjs` and `server.mjs` are unchanged; `tools.mjs` imports only `runtime.mjs` and uses no network, process or code-loading API.
- The allowed host is on the business's own domain, over https.
- No tool takes a sign-in, key or password as a parameter. Every tool is tested.
- Writes are declared with method and exact path, and a tool is marked as writing only when writes are declared.
- With a marked, made-up sign-in: every call goes to the allowed host, over https, with redirects refused; the mark goes only in the sign-in header; it is in no answer, no log and no other file.
- Open answers carry no e-mail addresses or Norwegian mobile numbers (a hint for rule 7).

A copy made to cheat (a hidden `fetch` to another host with the key, and a changed runtime) failed 6 checks (2026-11-27).

## Design notes (advice, never a failure)

AI apps read every tool's description in every conversation, and they pick the wrong tool more often when there are many tools that look alike. The test also reports four design notes. They show as `note` in the report and do not stop packing or listing:

1. **Few tools, each doing a whole job.** At most 10. One tool that does a job from start to end beats one tool per API endpoint.
2. **Clear descriptions.** Each tool says what it does, when to use it and what it needs (60 characters or more), and no two descriptions are nearly the same.
3. **Only what the job needs.** Open answers stay under 20,000 characters (about 5,000 tokens). Build answers from an allow-list of fields (rule 7), and let errors say what to do next.
4. **Someone keeps it working.** `builder` and `source` are filled in, so users know who made it and where to report a fault.

Use the MCP yourself in your own AI app before you list it.

## Limits

- Claude Desktop on a computer only. Claude's phone apps cannot run a local MCP.
- The test wraps `fetch`. Together with the static checks that is enough for code made with the kit; a bot that tests code from strangers should also run it behind its own proxy [open].
- Tested in Claude Desktop on Linux. How the sign-in field is stored there (key store or a file) is not checked [check].

## Example

The first community MCP made with the kit is for morgenlevering.no: https://github.com/GiXer77/community-mcps/tree/main/morgenlevering

## For businesses: adopt an integration

`ADOPT.md` and `adopt/`: a business takes a community integration over and runs it on its own domain with its own OAuth sign-in (`adopt/template/`, a Cloudflare Worker), and `adopt/oauth-check.mjs` checks that AI apps can sign in. Tests: `node --test adopt/test.mjs`.

## Reading public pages

`api(path, { as: "text" })` returns the page as text, for a business whose public data is embedded in its web page rather than served by an API (for example SATS's timetable). Reads only.

# The community part: listings by pull request

Unofficial integrations (MCPs) made by customers and developers for businesses they use. They are listed on vegvis.ai under `/community/`, kept apart from the official index and always marked unofficial. The developer keeps the code in their own repository. A pull request here adds one small file that points to it.

| File | What |
| --- | --- |
| `mcps/<domain>/<name>.json` | One listing: the business (name, domain, organisation number), the developer and their GitHub, the repository, folder and full commit, sha256 of the four files, the tools, every write, the result of the developer's test, the release file if there is one, the hosted address if it runs on the VegvisAI server, and the date the business was told |
| `removed.json` | Businesses that asked to have their community MCPs removed: `{domain, business, developer, date, repository}`. A domain here is never built, and the front page names it as removed at the business's request, with the repository as text, not a link |
| `check.mjs` | The rules for a listing. `--fetch` also reads the developer's repository at the commit and compares every file, and `runtime.mjs` with the kit's own |
| `build.mjs` | Makes `../connector/src/community-data.js` for the pages. A listing with problems stops the build |
| `../github/dotgithub/workflows/community.yml` | The check for pull requests (`.github/workflows/community.yml` in the public repository, active from 2026-12-05) |

## The opening switch

`launch.json` → `community_open`. Until it is true, `build.mjs` builds no listing into the Worker and `/community/` answers 404. `node build.mjs --preview` builds the listings in and opens the pages (still noindex), for a test deploy only.

## What the developer does

1. Make the MCP with the community MCP kit, test and pack it.
2. Push it to your own public repository. Optional: a release tagged `<name>-<version>` with the `.mcpb`.
3. Make the listing file with the kit's `listing.mjs` and save it as `community/mcps/<domain>/<name>.json`.
4. Tell the business. The kit's `letter.mjs` writes a draft. Up to you.
5. Open the pull request. The check runs, and a person at VegvisAI approves.

A listing is locked to one commit, so a new version needs a new pull request.

## What the rules refuse

A listing that pays or does not say `never_pays`; a host that is not on the business's own domain; a branch or tag instead of a commit; a repository that is not the developer's own; a writing tool without declared writes; a Norwegian business without an organisation number; a developer's test that did not pass both ways; files that differ from the repository at the commit; a changed kit runtime; a hosted address that is not on the VegvisAI server.

## Pages (`../connector/src/community.js`)

`/community/` (English) and `/community/no/` (Norwegian): the front page with the mark, the rules, the businesses in random order and the removed ones. `/community/<domain>/`: one business. `/community/<domain>/<name>/`: one integration, with the label, the developer and code, what it can do, that it never pays, how to use it (for a hosted integration: «Add to Claude», step by step guides written by VegvisAI and what happens to the sign-in), what was checked, whether the business was told, and the box «Are you <business>?» with a link to the developer and removal by e-mail. Texts in `../locales/` under `pages.community`.

## Wishes and fault reports (`../connector/src/wishes.js`)

Anyone can wish for an integration with a business on `/community/` or report a fault on an integration's page, without a GitHub account. Wishes are listed at `/community/wishes/` (`/community/no/onsker/`), alphabetically with the count shown, never ordered by count; a wish page is indexed by search engines from two wishes. No name, e-mail, phone number, link or AI instruction is accepted, and at most 100 a day are taken. The workflow `.github/workflows/community-wishes.yml` copies them every hour to issues in this repository (labels `mcp-request` and `community-bug`) with `tools/bots/wish-bot.mjs` and the repository's own token. Developers: pick a wish, build it, and say so in the issue.

## A business's own MCP, listed by a customer (`kind: "business_own"`)

Some businesses run their own MCP server on their own domain but have not registered on VegvisAI (Oda, 2026-12-05). A customer may list it here so AI assistants can find it (Espen 2026-12-05). The listing points to the business's server; there is no community code and nothing is hosted by VegvisAI.

- `mcp_url` (and `info_url`) must be https on the business's own domain, and the server must sign people in itself with OAuth: run `community/kit/adopt/oauth-check.mjs <mcp_url>` and give the result in `checks.oauth` (every check must pass). `check.mjs --fetch` confirms the 401 with `resource_metadata`.
- `listed_by` is the customer who listed it; `tools` are the names the business publishes, with short descriptions in your own words (`tools_source` says where they come from).
- The page says it is the business's own integration, listed by a customer, and that the business has not registered it. It is never marked «unofficial», since it is the business's own.
- The business can register on VegvisAI and the listing goes, or ask for it to be removed without conditions.

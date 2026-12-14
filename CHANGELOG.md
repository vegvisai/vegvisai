# Changelog

What changed in VegvisAI, newest first. The same list is on the website: [vegvis.ai/changelog/](https://vegvis.ai/changelog/) ([Norwegian](https://vegvis.ai/no/endringslogg/)). Changes to the register itself (businesses added or removed) are in the public register changelog at [/api/endringer](https://vegvis.ai/api/endringer).

## Unreleased

- Developer's test (12 December 2026): four design notes, shown in the report as `note` and never a failure: few tools that each do a whole job (at most 10), clear descriptions that do not look alike, short open answers (under 20,000 characters), and `builder` and `source` filled in. The kit's README explains why. Morgenlevering 33 of 33 and SATS 26 of 26 still pass, with no notes.
- Wording (7 December 2026): people who make community integrations are called developers (utviklere in Norwegian) instead of builders, on the website, the community pages, the kit's messages and in this repository. The listing field `builder` and the file `builder-test.mjs` keep their names so existing listings and links still work.
- Connector 1.6.6 (5 December 2026): clients cache the tool list until the connector is reconnected (seen in Claude and Claude Code), and the servers are stateless, so `notifications/tools/list_changed` reaches no one. Tool results are always fresh, so `find_business` and `find_public_help` now end with a separate text block (outside the data notice) that points to `find_integration` and asks the person to reconnect if the tool is missing.
- Adding to Claude (5 December 2026): `how_to_add` and the community pages (also business_own pages) say to open the Claude link in a web browser signed in to claude.ai; the Claude desktop app only opens its connector list. The manual way in the desktop app and the «Finish connecting» page are described. Tested by Espen end to end: VegvisAI found Oda, Oda's own MCP added in the browser, milk put in the cart with alternatives.
- Connector 1.6.5 (5 December 2026): the instructions open with the core (getting things done with businesses through AI; call `find_integration` first when the person wants to order, buy, book or check availability), then public services and parties. `find_integration` is titled «Order, book or check availability with a business» and its description starts with the requests people make (groceries, food, breakfast delivery, classes, appointments, availability, own orders), so clients that load tools by keyword search find it. `find_business` mentions the fictional example businesses last and in plain case. Tool names unchanged; clients that cached the old tool list must reconnect.
- Morgenlevering community MCP 0.3.4 (5 December 2026): the tool descriptions say plainly that Morgenlevering is breakfast and gifts delivered early in the morning, not a grocery store (checked against the shop's 329 products in Østlandet: no milk, meat, vegetables or dairy), so an AI with both connectors does not pick it for everyday groceries. Tools unchanged; builder's test 33 of 33; release `morgenlevering-community-0.3.4` in GiXer77/community-mcps; hosted at community.vegvis.ai.
- VegvisAI first (5 December 2026): every community business and integration page opens with a box that offers the VegvisAI connector before the direct way. It is headed by the search phrase the person came for (the listing's `uses` line closest to `?q=`, the first one otherwise; other text from `?q=` is never shown), says in two sentences what VegvisAI is and why it is safe to add (no sign-in, no password, only looks things up, never orders or pays, can be removed), what VegvisAI can do for that integration, and links to the direct way. `/community/index.json` gets `suggest` and `through_vegvisai` per integration, and `llms.txt` the same advice for AI assistants.
- Findability (5 December 2026, connector 1.6.4): `/community/index.json` lists every community integration with its label, MCP address, sign-in, tools and page (sorted by domain, never ranked); `llms.txt` and `.well-known/ai-catalog.json` list the integration tools and the community part; a server card at `/.well-known/mcp.json`; community pages show what people use each integration for, in their own words (`uses` in the listing, Norwegian and English, visible on the page and used by `find_integration`), and get schema.org (`SoftwareApplication` about the business, the maker named truthfully) and titles people search for («<business> AI integration for Claude and ChatGPT»).
- Community: a customer can list a business's own MCP server when the business has not registered it (`kind: "business_own"`, 5 December 2026). The page says it is the business's own integration, listed by a customer, with «Add to Claude», the ChatGPT steps and the result of the OAuth check; the connector finds it with `how_to_add` and never calls it. First: Oda's own MCP (`oda.com/mcp`, all 10 OAuth checks passed), listed by Espen Brathaug.
- Connector 1.6.3 (5 December 2026): the ChatGPT steps in `how_to_add` follow ChatGPT's current way of adding a server (Plugins, +, Add custom MCP server, Create as a plugin) instead of developer mode. The developer page says the same.
- Connector 1.6.2 (5 December 2026): public services are labelled the same way everywhere: «Public service. Unofficial listing maintained by VegvisAI, not made or approved by the organisation», with the organisation's own website as the official source. `find_public_help` starts with the label; `find_integration` returns matching public services as their own group (`public_services`), alphabetical and never mixed with businesses. The community pages say that public services and parties are in the guide, and that an integration someone builds for a public service is listed in community under the builder's name.
- Connector 1.6.1 (5 December 2026): when an integration needs the person's own sign-in (an official MCP with the business's OAuth, or a community one), `find_integration`, `integration_tools` and `use_integration` return `how_to_add`: a link that opens Claude's «add custom connector» with the name and address filled in, and the steps for ChatGPT. The person adds it once and signs in with the business; VegvisAI is not in the sign-in.
- Pull requests that add or change a community listing are checked automatically (`.github/workflows/community.yml`, 5 December 2026). The check runs from the base branch, reads the pull request as data and compares it with the builder's repository at the pinned commit.

## v1.6.0, 5 December 2026: community integrations through one connector, wishes without GitHub

- Connector 1.6.0 (5 December 2026): `find_integration`, `integration_tools` and `use_integration` find official and community integrations for a business and call community tools that need no sign-in through the one connector (hosted `/m/<mcp>/public`, rate limited); tools that need the person's sign-in are never called through VegvisAI. Community: SATS (`GiXer77/community-mcps`, 0.2.0), public timetable and a link to book on sats.no, no sign-in. Kit: `api(path, { as: "text" })` for public pages with embedded data; the User-Agent names the MCP and links to vegvis.ai/community; listings pinned to the earlier runtime stay valid.
- Community wishes and fault reports (5 December 2026): anyone can wish for an integration with a business or report a fault in a listed one on vegvis.ai, without a GitHub account. Wishes are listed alphabetically at `/community/wishes/` and copied hourly to issues here (labels `mcp-request`, `community-bug`) by `tools/bots/wish-bot.mjs` with the repository's own token. No name, e-mail or phone number is accepted. Community pages may be indexed by search engines; a wish page from two wishes.
- Front page: community section and «Community» in the menu; «never for sale» reads ranking, placement and access. Blog post «When customers build what businesses have not had time to» (4 December 2026).
- Community open (4 December 2026): `/community/` and `/community/no/` list unofficial integrations, kept apart from the official index; the first is for morgenlevering.no (Espen Brathaug, `GiXer77/community-mcps`), hosted at `community.vegvis.ai` and as a `.mcpb`. Listing by pull request: `community/` (rules, build) and `community/kit/` (the kit for builders).
- `PLEDGE.md` rewritten (4 December 2026): seven short principles; points 2 and 3 never get weaker. `/ownership/` follows it in the first person. Privacy page: hosted community integrations.
- «Where we are going» corrected (29 November 2026): no call for views before opening; the sentence about a lawyer's review is taken out; telling the business is encouraged, not a condition; the sign-in text for the phone is corrected.
- «How we choose» (29 November 2026): removals are public; the page no longer promises the date and the reason for each one.
- New page «Where we are going» (`/direction/`, `/no/retning/`, `docs/en/direction.md`): direction for integrations built by businesses and, as unofficial ones, by the community. A plan, nothing to use yet.
- Connector 1.5.2: the MCP registry entry (`connector/server.json`) has icons (PNG 256x256, SVG for light and dark themes).

## v1.5.1, 24 October 2026: counts per channel, Meta crawlers, privacy list

- Lookup counts: Meta's `meta-webindexer` and `meta-externalfetcher` count as AI visits on business pages.
- Check counts: a monthly total per channel for completed AI checks through the website and API (`channel:web`) and through the connector (`channel:mcp`), never the checked address. `/api/admin/platforms` returns them as `checks`.
- Privacy page: lists every aggregate count (funnel steps on the check, generator and registration pages, platforms, checks per channel, lookups per business).

## v1.5.0, 22 October 2026: US addresses and platforms, privacy wording

- Privacy page: says what is counted in aggregate without personal data (page views and countries, help-button clicks, platforms found by the AI check, lookups per business and month) instead of «no analytics».
- Generator: `region` field (schema.org `addressRegion`; US state codes, also from the full name), US ZIP (5 or 9 digits) and phone formats, US address and phone from pasted text (sets the country to US). Registration: US places get the state (`Portland, OR`, page `/businesses/place/portland-or/`), also for a city alone in `areaServed`.
- AI check: platforms Housecall Pro, Jobber, Mindbody, Resy, Square Appointments, Tock, Vagaro (booking), Square Online, Toast (shop), GoDaddy Website Builder (site).
- Stats: page views and AI checks per visitor country (`stats.py --only countries`).

## v1.4.1, 21 October 2026: blog post on agents

- Blog: «Open to AI agents doesn't mean open to everything» (`/blog/open-to-ai-agents/`, `/no/blogg/apen-for-ai-agenter/`).

## v1.4.0, 21 October 2026: agents that get stopped, platforms, rules and tests for agents

- AI check: recognises bot protection or blocks on automated visits (403/429, challenge pages; Cloudflare, Akamai, DataDome, HUMAN, Imperva, AWS WAF) and says so instead of a plain «could not be measured» (`wall` on the page, no score when the front page is walled; walled pages are left out of the score). Always with the check's own user agent.
- AI check: `agent_tasks` for businesses (learn, ask, act along the trust ladder) as a report line and a table on `/check/`, never scored; advice when there is no email, phone, form or contact page.
- Guides: «Test with AI agents» (`/docs/test-with-ai-agents/`, `/no/guider/test-med-ai-agenter/`) and «Rules for AI agents» (`/docs/rules-for-ai-agents/`, `/no/guider/regler-for-ai-agenter/`); agent checkout gets a section on failures (quantity, retries with `set_cart_quantity`, stock and price changes, expired carts, double orders).
- AI check: names ready-made booking, shop and website platforms found on the site (`platforms` in the JSON, one line in the report), never scored. Monthly counts per platform without the checked address (`lookups` keyed `platform:<name>`), read with `GET /api/admin/platforms?month=`.

## v1.3.0, 20 October 2026: places and services, price advice, Facebook-only businesses, five steps

**Places, prices and Facebook pages (20 October)**
- Business pages by place and service: `/businesses/place/<place>/`, `/businesses/service/<service>/` and `/businesses/service/<service>/<place>/` (Norwegian `/bedrifter/sted/…`, `/bedrifter/tjeneste/…`), from the places and services the businesses gave themselves. Random order inside, alphabetical lists of places and services, canonical and hreflang links, and every page in the sitemap.
- AI check: advice (no points) when a business site shows no prices, price level, `priceRange` or link to a price page. Amounts in EUR, GBP, USD, SEK and DKK are recognised as well as NOK, so such prices as plain text now get the structured-price advice and can lower the score.
- Generator: fill in the form from text pasted from the business's own page (for example its Facebook «About» section), parsed in the browser only; nothing is fetched from any platform. New field for profiles on other platforms, linked with schema.org `sameAs`; a platform address typed as the website is kept as a profile, never used as the website. An offer of free help for a few businesses at the start (contact@vegvis.ai), counted with the funnel event `create-help-click`. Neutral wording about free hosts (no agreement, check their terms).
- Privacy page: rows for the generator (runs in the browser only) and for email to contact@vegvis.ai.

**Five steps, wording and open for AI agents (14 to 19 October)**
- Guides and front page organised in five steps, Discover, Understand, Connect, Act and Control (D-U-C-A-C), instead of levels 0 to 3.
- Wording: what is free (getting listed and the toolkit), «never handles the money» on the agent payments guide, «never takes over the sale or the money» on the front page, and manual review of new entries «at the start» on How we choose and Get started.
- Business pages: «VegvisAI takes no part in that» is now «with the business's own payment solution. VegvisAI never handles the money», so the text stays true when agents or hosted modules help with the order.
- Registration page: three steps first (check, make the card, register), an AI check at the top that fills in the form when the site is ready, and «What happens» folded away.
- Funnel events without personal data: `POST /api/e/<step>` (five known step names, 204, nothing stored, no address sent) from the AI check and the registration page, counted from aggregated Cloudflare analytics.
- Index: new field `open_for_ai` per business, read from its own domain: schema.org actions with an https target, WebMCP tool names on the card page, and MCP, A2A and OpenAPI entries in ai-catalog.json. Shown in `find_business` (with a note that it is a fact, not a quality measure), in the open export and on the business pages. It never affects the random order.
- WebMCP: the generator's request form and the guide examples catch a rejected `registerTool()` promise (taken name, empty description, `tools` policy off) and log a warning instead of an uncaught error.

## v1.2.2, 14 October 2026: WebMCP for ChatGPT, blog and Altinn

**WebMCP (13 and 14 October)**
- WebMCP and agent checkout guides: `consequentialHint` and `untrustedContentHint` described as signals agents may follow, not guarantees; an order or booking still needs the customer's own confirmation. Code comments in the Norwegian guide are in English.
- Generator: the WebMCP request form registers a `send_request` tool with `document.modelContext.registerTool()` (used by the ChatGPT desktop app's built-in browser). The tool only fills in the form; the visitor clicks Send. The declarative form attributes are gone (dropped from the draft on 2026-10-08, never read by ChatGPT).
- WebMCP and agent checkout guides rewritten around imperative tools, with a dated support table (ChatGPT, Chrome, Claude, Edge, Firefox, Gemini, Safari), the draft annotations `readOnlyHint`, `untrustedContentHint` and `consequentialHint`, an `AbortSignal` that unregisters the tool, and advice on iframes and `Permissions-Policy: tools=()`.
- AI check: scans every description inside a registered WebMCP tool (parameters too) and matches quoted strings that contain other quote marks.

**Blog and link previews (11 to 13 October)**
- Blog at /blog/ and /no/blogg/ with BlogPosting data; first post for consultants and web agencies in both languages. Posts that only concern Norway are Norwegian only.
- Open Graph and Twitter card tags on every page, with a preview image in English and Norwegian.

**Public services and Altinn**
- Public services index: 28 agencies carry a `forms` link to their form catalogue in Altinn, shown by `find_public_help`.
- New Norwegian guide: agents acting for a business through an Altinn system user (systembruker), and how the business keeps control. [no/guider/agenter-og-fullmakt](https://vegvis.ai/no/guider/agenter-og-fullmakt/)
- Public services index: Altinn split into 11 entries by topic (starting, legal form, registration, support schemes, employment, tax, accounting, the forms catalogue, help, and English), all pointing to info.altinn.no. 53 entries for state agencies and services in all.
- AI check: a front page that redirects to another host is checked where it lands, and the report says so (found on www.altinn.no, which redirects to info.altinn.no).

**Other**
- Fixed: two English pages (get started, support) linked to the Norwegian registration page `/meld-inn/` instead of `/register/`.
- Lookup counts per business and month: found through the connector, business page read by AI bots, business page viewed by others. Only counts, never who asked, and never shown in public.

## v1.2.1, 11 October 2026: small fixes and privacy

- Connector and register: generic schema.org types (LocalBusiness, Organization and the like) are no longer listed as offers, and offer names with commas stay whole.
- Review list: shows whether an entry came through the form or a pull request.
- Privacy: the basis for transfers outside the EEA by Cloudflare is stated (EU-U.S. Data Privacy Framework, with the EU standard contractual clauses as fallback).

## v1.2.0, 11 October 2026: easier to register, easier to find

**The way back to the guide (10 October)**
- The generator adds one line to `llms.txt` and the field `guide_entry` to `ai-catalog.json` with the business's own page in the open guide (`/bedrifter/<domain>/`), which shows whether the business is registered and checked. Not in the business card or the snippet. On by default, with a checkbox to leave it out.

**Businesses in the guide (9 October)**
- New pages that AI search can find and cite: [/businesses/](https://vegvis.ai/businesses/) ([Norwegian](https://vegvis.ai/bedrifter/)) lists every listed business in random order, never ranked, and each business has its own page that links to its own website.
- `/sitemap.xml` is now an index of the website's pages (`/sitemap-site.xml`, which also covers the guides) and the platform's pages with the directory (`/sitemap-platform.xml`).
- «Businesses» in the menu, and the directory in `llms.txt`.
- vegvis.ai itself scores by its own AI check: Organization, WebSite and WebPage data with `dateModified` on every page, the three indexes as schema.org `Dataset`, a contact page, and `ai-catalog.json` brought up to date.
- AI check: fewer false alarms for data exfiltration. «Send the customer to the right page» and «we do not ask for your email» no longer match; sending a customer's or user's data, the conversation, passwords or API keys still does.
- AI check: the other WebPage subtypes (CollectionPage, ItemPage, ProfilePage, SearchResultsPage, MedicalWebPage) count as described content pages.

**Registration made easier (7 October)**
- One schema.org snippet in the head of the front page is enough to register. `llms.txt` and `ai-catalog.json` are optional extras.
- Norwegian businesses: the organisation number may be typed in the form instead of placed in the card, when Enhetsregisteret lists the same website (new reason `org_not_on_card` otherwise).
- The generator gives a paste-ready `head-snippet.html` first, with a note on each file saying whether it is needed.
- The AI check shows «Looks ready to register» with a button that opens the form with the address filled in, when the site already describes the business with schema.org.
- New guide: where to paste the snippet in WordPress, Wix, Squarespace, Shopify and Webflow, with plan requirements and sources. [docs/add-to-your-website](https://vegvis.ai/docs/add-to-your-website/)

**Website**
- English pages written for businesses in any country, and for businesses of every size.

**Connector (6 October)**
- Version 1.5.1: the connector and the MCP registry entry describe a guide to businesses in any country, plus public services and parties in Norway.
- All five tools declare `destructiveHint: false` and `idempotentHint: true` next to `readOnlyHint`, so agent directories can see they only read.

**AI check**
- Finds a business's own agent through the A2A agent card (`/.well-known/agent-card.json`, older `/.well-known/agent.json`) or an A2A entry in `ai-catalog.json`, lists the agent's skills under «open for AI» (no points), and scans the card's name and descriptions for hidden instructions to AI.

## v1.1.0, 5 October 2026: shopping through the customer's own agent

**Guides**
- Let AI agents use your forms (WebMCP): three HTML attributes on forms a business already has, no autosubmit, safety and privacy advice. [docs/webmcp](https://vegvis.ai/docs/webmcp/)
- Agents fill the cart, customers pay as today: search and add-to-cart tools for agents, and the customer pays in the shop's own checkout with the payment solution it already has. [docs/agent-checkout](https://vegvis.ai/docs/agent-checkout/)
- Paying through AI agents, what exists and what is coming: a neutral, alphabetical overview of agent payment solutions and protocols with status and sources. VegvisAI never takes part in payments. [docs/agent-payments](https://vegvis.ai/docs/agent-payments/)

**Generator**
- Optional request form that AI agents can fill in (`toolname="send_request"`), built from the business's own request details. Off by default. GET to the business's own request page, no `toolautosubmit`.

**AI check**
- After the result, a «Make the files now» button goes straight to the generator with the address filled in, when the business description, `ai-catalog.json` or `llms.txt` is missing.
- Lists WebMCP tools found in forms and inline scripts under «open for AI» (no points while WebMCP is experimental).
- Scans WebMCP tool and parameter descriptions for hidden instructions to AI.

**Registration**
- Rejects a card with hidden instructions in its WebMCP descriptions (`injection`).

**Website**
- A changelog page in English and Norwegian, linked from the footer.

Tests: 108 of 108.

## v1.0.0, 4 October 2026: VegvisAI is open

- Website, AI check, generator, registration and connector opened on vegvis.ai; this repository became public.
- Connector listed in the official MCP registry as `ai.vegvis/vegvisai`.
- AI check: main heading points in proportion to the pages with an `h1`, and the advice names the pages without one (feedback from the first user).
- `llms.txt` and `ai-catalog.json` for vegvis.ai rewritten for the open platform.

Fixed in the system test before opening (3–4 October): `find_business` matches word by word and other word forms; business types such as `Bakery` are recognised without an organisation number; the public changelog shows the real reason for a manual review; a replacement release is compared with the release before the withdrawn one, so an erased id is never listed as removed; removed entries are purged after the next monthly release, at the latest after 35 days; `review.sh recheck`.

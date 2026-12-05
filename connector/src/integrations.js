// One connector, many integrations (Espen 2026-12-05: «master-MCP … både Community og offisielle»).
// Every MCP added to an AI app puts all its tools in the AI's context. Through the VegvisAI connector the
// AI finds integrations (find_integration), loads the tools of one only when needed (integration_tools),
// and calls tools that need no sign-in (use_integration). Tools that need the person's own sign-in are
// never called through VegvisAI: the answer gives the link to add that integration directly, so VegvisAI
// never holds many sessions for one person (no single leak can hit them all).
// Order is random and never bought (P21); community integrations always carry their label (P65).
import { needMatches } from "./innmelding.js";

const TIMEOUT_MS = 15000;

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const hostedOf = (l) => {
  try {
    const u = new URL(l.hosted?.url);
    const m = u.pathname.match(/^\/m\/([a-z0-9-]+)\/mcp$/);
    return m && u.protocol === "https:" ? { origin: u.origin, name: m[1] } : null;
  } catch { return null; }
};
const idOf = (l) => `${l.domain}/${l.name}`;

// How the person adds an integration to their own AI app, once (Espen 2026-12-05). The sign-in then
// goes straight between the AI app and the business (OAuth) or the hosted MCP; VegvisAI is not in it.
// The Claude link is the same one the community pages use («Add to Claude»).
export function howToAdd(name, url) {
  if (!/^https:\/\//.test(String(url || ""))) return undefined;
  return {
    address: url,
    claude: {
      link: `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(name)}&connectorUrl=${encodeURIComponent(url)}`,
      steps: [
        "Open the link in a web browser where you are signed in to claude.ai (on a computer or a phone), not inside the Claude desktop app: the desktop app only opens its list of connectors. Claude shows the name and address filled in, with a warning that the connector was suggested by a link. Check that the address is the one above, then press Add. In the desktop app instead: Settings, Connectors, add a custom connector, and paste the name and the address above.",
        "Press Connect and sign in on the page that opens, if it asks. That page belongs to whoever runs the integration, not to VegvisAI. If a page says «Finish connecting» and you started this yourself, press its button to finish.",
        "Done. The connector follows the Claude account, so it also works in the Claude app on the phone.",
      ],
    },
    chatgpt: {
      steps: [
        "In ChatGPT (in the browser or the app): open Plugins, press +, and choose Add custom MCP server. If it is not there, the plan or the workspace's admin settings may not allow custom servers yet (the menu names can change).",
        "Name it, paste the address above as the server URL and choose OAuth if asked. Read the warning, choose to continue, then Create as a plugin.",
        "Sign in on the page that opens, if it asks, approve the access and install the plugin. Then choose it in a chat.",
      ],
    },
    other_apps: "Any app that supports remote MCP servers: add the address above as a remote MCP server.",
    say_to_user: "Give the person the Claude link or the steps for their AI app. Adding it is their choice; never add or sign in for them.",
  };
}

// A business's own MCP on its own domain, listed by a customer (kind business_own, Espen 2026-12-05).
const ownLabel = (l) => `${l.business}'s own integration on ${l.domain}. Listed on vegvis.ai/community by a customer (${l.listed_by?.name}) because ${l.business} has not registered it on VegvisAI.`;
function ownEntry(l, origin) {
  return {
    integration: idOf(l),
    kind: "the business's own (listed by a customer)",
    label: ownLabel(l),
    business: l.business,
    domain: l.domain,
    what: l.description,
    tools: (l.tools || []).map((t) => t.name),
    needs_sign_in: true,
    usable_here: false,
    add_directly: l.mcp_url,
    how_to_add: howToAdd(l.business, l.mcp_url),
    page: `${origin}/community/${l.domain}/${l.name}/`,
  };
}

function communityEntry(l, origin) {
  if (l.kind === "business_own") return ownEntry(l, origin);
  const h = hostedOf(l);
  return {
    integration: idOf(l),
    kind: "community (unofficial)",
    label: `Unofficial. Made by ${l.builder?.name}, not by ${l.business}. ${l.business} has not checked or approved it.`,
    business: l.business,
    domain: l.domain,
    what: l.description,
    tools: (l.tools || []).map((t) => t.name),
    needs_sign_in: !!l.sign_in,
    usable_here: !!h,
    add_directly: h ? `${h.origin}/m/${h.name}/mcp` : null,
    how_to_add: h && l.sign_in ? howToAdd(`${l.business} (community)`, `${h.origin}/m/${h.name}/mcp`) : undefined,
    page: `${origin}/community/${l.domain}/${l.name}/`,
  };
}

function officialEntry(e) {
  const o = e.open_for_ai || {};
  return {
    integration: null,
    kind: "official (published by the business)",
    business: e.name,
    domain: e.domain,
    mcp_server: o.mcp || null,
    webmcp_tools: o.webmcp?.length ? o.webmcp : undefined,
    openapi: o.openapi || undefined,
    how_to_add: o.mcp ? howToAdd(e.name, o.mcp) : undefined,
    note: "Published by the business on its own domain. The person adds its MCP server to their AI app once (how_to_add) and signs in with the business; then the AI uses it directly, also on the phone. VegvisAI does not call it for them.",
  };
}

// Public services (P22, P34, Espen 2026-12-05 «gå for C»): listings VegvisAI maintains, not integrations and
// not community. A separate group, alphabetical, never mixed with or ranked against businesses.
export const PUBLIC_LABEL = "Public service. Unofficial listing maintained by VegvisAI, not made or approved by the organisation. Its own website is the official source and always comes first.";

export function publicMatches(q, entries = []) {
  const key = (t) => String(t ?? "").toLowerCase().replace(/\s+kommune$/, "").trim();
  return entries
    .filter((e) => e.url && (e.level === "municipality" ? key(e.name) === key(q) : needMatches(q, [e.name, e.what, ...(e.topics || [])])))
    .sort((a, b) => a.name.localeCompare(b.name, "nb"))
    .slice(0, 10)
    .map((e) => ({ kind: "public service (unofficial listing by VegvisAI)", name: e.name, official_source: e.url, what: e.what, forms: e.forms || undefined }));
}

export async function findIntegration({ business, need } = {}, origin, { listings = [], listed = async () => [], publicEntries = [] } = {}) {
  const q = String(business || need || "").trim();
  if (!q) return { error: "Say which business or what you need, for example «SATS» or «gym class booking»." };
  const community = listings.filter((l) => needMatches(q, [l.business, l.domain, l.description, ...(l.tools || []).map((t) => t.description), ...Object.values(l.uses || {}).flat()]));
  const official = (await listed(q)).filter((e) => e.open_for_ai && (e.open_for_ai.mcp || e.open_for_ai.webmcp?.length || e.open_for_ai.openapi));
  const pub = publicMatches(q, publicEntries);
  return {
    found: community.length + official.length + pub.length,
    integrations: shuffle([...community.map((l) => communityEntry(l, origin)), ...official.map(officialEntry)]),
    public_services: pub.length ? { label: PUBLIC_LABEL, order: "Alphabetical, kept apart from businesses and never ranked against them.", entries: pub } : undefined,
    how: "Random order; nothing here is ranked or bought. For a community integration with usable_here true, call integration_tools, then use_integration for tools that need no sign-in. Tools that need the person's own sign-in work only after the person adds the integration directly (add_directly); how_to_add has a ready Claude link and the steps for ChatGPT (Plugins).",
  };
}

function hostedFor(listings, integration) {
  const l = listings.find((x) => idOf(x) === String(integration || "").toLowerCase());
  return l ? { l, h: hostedOf(l) } : null;
}

async function call(url, init = {}) {
  const r = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "content-type": "application/json", "user-agent": "vegvisai-connector (+https://vegvis.ai/)", ...(init.headers || {}) } });
  const body = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, body };
}

export async function integrationTools({ integration } = {}, { listings = [] } = {}) {
  const hit = hostedFor(listings, integration);
  if (!hit) return { error: "Unknown integration. Use find_integration first; integration looks like «sats.no/sats-community»." };
  if (hit.l.kind === "business_own") return { integration: idOf(hit.l), label: ownLabel(hit.l), tools_here: [], tools_after_adding_directly: (hit.l.tools || []).map((t) => ({ name: t.name, description: t.description })), add_directly: hit.l.mcp_url, how_to_add: howToAdd(hit.l.business, hit.l.mcp_url), note: `Every tool needs the person's own sign-in with ${hit.l.business}, so none can be used through VegvisAI.` };
  if (!hit.h) return { error: "This integration is not hosted by VegvisAI, so it cannot be used through this connector.", page: hit.l.repository };
  const r = await call(`${hit.h.origin}/m/${hit.h.name}/public`);
  if (!r.ok) return { error: "The integration did not answer. Try again in a while." };
  const here = new Set(r.body.tools.map((t) => t.name));
  return {
    integration: idOf(hit.l),
    label: r.body.label,
    tools_here: r.body.tools,
    tools_after_adding_directly: (hit.l.tools || []).filter((t) => !here.has(t.name)).map((t) => ({ name: t.name, description: t.description })),
    add_directly: `${hit.h.origin}/m/${hit.h.name}/mcp`,
    how_to_add: hit.l.sign_in ? howToAdd(`${hit.l.business} (community)`, `${hit.h.origin}/m/${hit.h.name}/mcp`) : undefined,
  };
}

export async function useIntegration({ integration, tool, arguments: args } = {}, { listings = [] } = {}) {
  const hit = hostedFor(listings, integration);
  if (hit?.l.kind === "business_own") return { error: `This is ${hit.l.business}'s own integration and needs the person's own sign-in with ${hit.l.business}. Add it directly.`, add_directly: hit.l.mcp_url, how_to_add: howToAdd(hit.l.business, hit.l.mcp_url) };
  if (!hit?.h) return { error: "Unknown integration, or not usable through this connector. Use find_integration first." };
  if (typeof tool !== "string" || !/^[a-z0-9_]{1,60}$/.test(tool)) return { error: "Give the tool name from integration_tools." };
  const r = await call(`${hit.h.origin}/m/${hit.h.name}/public`, { method: "POST", body: JSON.stringify({ tool, arguments: args && typeof args === "object" ? args : {} }) });
  if (r.status === 403) return { error: r.body.error, add_directly: `${hit.h.origin}/m/${hit.h.name}/mcp`, how_to_add: howToAdd(`${hit.l.business} (community)`, `${hit.h.origin}/m/${hit.h.name}/mcp`) };
  if (r.status === 429) return { error: "Many calls in a short time. Wait a minute." };
  if (!r.ok) return { label: r.body.label, error: r.body.error || "The integration did not answer. Try again in a while." };
  return { integration: idOf(hit.l), label: r.body.label, data: r.body.data };
}

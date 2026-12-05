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

function communityEntry(l, origin) {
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
    note: "Published by the business on its own domain. Add its MCP server in your AI app to use it; VegvisAI does not call it for you.",
  };
}

export async function findIntegration({ business, need } = {}, origin, { listings = [], listed = async () => [] } = {}) {
  const q = String(business || need || "").trim();
  if (!q) return { error: "Say which business or what you need, for example «SATS» or «gym class booking»." };
  const community = listings.filter((l) => needMatches(q, [l.business, l.domain, l.description, ...(l.tools || []).map((t) => t.description)]));
  const official = (await listed(q)).filter((e) => e.open_for_ai && (e.open_for_ai.mcp || e.open_for_ai.webmcp?.length || e.open_for_ai.openapi));
  return {
    found: community.length + official.length,
    integrations: shuffle([...community.map((l) => communityEntry(l, origin)), ...official.map(officialEntry)]),
    how: "Random order; nothing here is ranked or bought. For a community integration with usable_here true, call integration_tools, then use_integration for tools that need no sign-in. Tools that need the person's own sign-in work only after the person adds the integration directly (add_directly).",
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
  };
}

export async function useIntegration({ integration, tool, arguments: args } = {}, { listings = [] } = {}) {
  const hit = hostedFor(listings, integration);
  if (!hit?.h) return { error: "Unknown integration, or not usable through this connector. Use find_integration first." };
  if (typeof tool !== "string" || !/^[a-z0-9_]{1,60}$/.test(tool)) return { error: "Give the tool name from integration_tools." };
  const r = await call(`${hit.h.origin}/m/${hit.h.name}/public`, { method: "POST", body: JSON.stringify({ tool, arguments: args && typeof args === "object" ? args : {} }) });
  if (r.status === 403) return { error: r.body.error, add_directly: `${hit.h.origin}/m/${hit.h.name}/mcp` };
  if (r.status === 429) return { error: "Many calls in a short time. Wait a minute." };
  if (!r.ok) return { label: r.body.label, error: r.body.error || "The integration did not answer. Try again in a while." };
  return { integration: idOf(hit.l), label: r.body.label, data: r.body.data };
}

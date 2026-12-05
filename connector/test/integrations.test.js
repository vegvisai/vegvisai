import { test } from "node:test";
import assert from "node:assert/strict";
import { findIntegration, integrationTools, useIntegration, howToAdd } from "../src/integrations.js";

const L = (over = {}) => ({ business: "SATS", domain: "sats.no", name: "sats-community", description: "Group class timetables at SATS.", builder: { name: "Kari" },
  sign_in: false, tools: [{ name: "find_classes", description: "Classes" }], hosted: { url: "https://community.vegvis.ai/m/sats-community/mcp" }, ...over });
const ML = L({ business: "Morgenlevering", domain: "morgenlevering.no", name: "morgenlevering-community", description: "Breakfast delivery.", sign_in: true,
  tools: [{ name: "search_products", description: "Products" }, { name: "my_orders", description: "Your orders" }], hosted: { url: "https://community.vegvis.ai/m/morgenlevering-community/mcp" } });

test("find_integration finds community and official integrations, labelled, never ranked", async () => {
  const official = { name: "Eksempel Bakeri AS", domain: "bakeri.example.no", open_for_ai: { mcp: "https://bakeri.example.no/mcp" } };
  const r = await findIntegration({ business: "SATS" }, "https://vegvis.ai", { listings: [L(), ML], listed: async () => [official, { name: "No AI", domain: "x.no" }] });
  assert.equal(r.found, 2);
  const c = r.integrations.find((i) => i.integration === "sats.no/sats-community");
  assert.match(c.label, /^Unofficial\. Made by Kari, not by SATS/);
  assert.equal(c.usable_here, true);
  assert.equal(r.integrations.find((i) => i.kind.startsWith("official")).mcp_server, "https://bakeri.example.no/mcp");
  assert.match(r.how, /Random order/);
  assert.ok((await findIntegration({}, "", {})).error);
});

test("integration_tools and use_integration go only to the hosted public endpoint", async () => {
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    seen.push([String(url), init.method || "GET", init.redirect]);
    if (init.method === "POST") {
      const b = JSON.parse(init.body);
      if (b.tool === "my_orders") return Response.json({ error: "needs sign-in" }, { status: 403 });
      return Response.json({ label: "Unofficial. Made by the community, not by Morgenlevering.", data: { ok: b.arguments } });
    }
    return Response.json({ label: "Unofficial.", tools: [{ name: "search_products", description: "Products", inputSchema: {} }] });
  };
  try {
    const t = await integrationTools({ integration: "morgenlevering.no/morgenlevering-community" }, { listings: [L(), ML] });
    assert.deepEqual(t.tools_here.map((x) => x.name), ["search_products"]);
    assert.deepEqual(t.tools_after_adding_directly.map((x) => x.name), ["my_orders"]);
    const u = await useIntegration({ integration: "morgenlevering.no/morgenlevering-community", tool: "search_products", arguments: { query: "brød" } }, { listings: [ML] });
    assert.deepEqual(u.data, { ok: { query: "brød" } });
    assert.match(u.label, /^Unofficial/);
    const no = await useIntegration({ integration: "morgenlevering.no/morgenlevering-community", tool: "my_orders" }, { listings: [ML] });
    assert.match(no.add_directly, /\/m\/morgenlevering-community\/mcp$/);
    assert.match(no.how_to_add.claude.link, /connectorUrl=https%3A%2F%2Fcommunity\.vegvis\.ai%2Fm%2Fmorgenlevering-community%2Fmcp/);
    assert.ok(t.how_to_add.chatgpt.steps.length);
    assert.ok((await useIntegration({ integration: "evil.example/x", tool: "a" }, { listings: [ML] })).error);
    assert.ok((await useIntegration({ integration: "morgenlevering.no/morgenlevering-community", tool: "../x" }, { listings: [ML] })).error);
    assert.ok(seen.every(([u, , r]) => u.startsWith("https://community.vegvis.ai/m/morgenlevering-community/public") && r === "manual"));
  } finally { globalThis.fetch = real; }
});

test("how_to_add gives a Claude link and ChatGPT steps for official and signed-in integrations", async () => {
  const official = { name: "Eksempel Bakeri AS", domain: "bakeri.example.no", open_for_ai: { mcp: "https://bakeri.example.no/mcp" } };
  const r = await findIntegration({ business: "SATS" }, "https://vegvis.ai", { listings: [L(), ML], listed: async () => [official] });
  const o = r.integrations.find((i) => i.kind.startsWith("official"));
  const u = new URL(o.how_to_add.claude.link);
  assert.equal(u.origin + u.pathname, "https://claude.ai/customize/connectors");
  assert.equal(u.searchParams.get("connectorUrl"), "https://bakeri.example.no/mcp");
  assert.equal(u.searchParams.get("connectorName"), "Eksempel Bakeri AS");
  assert.equal(r.integrations.find((i) => i.integration === "sats.no/sats-community").how_to_add, undefined);
  assert.equal(howToAdd("x", "http://plain.example/mcp"), undefined);
  assert.equal(howToAdd("x", "javascript:alert(1)"), undefined);
});

test("public services come as their own group, labelled, alphabetical, never mixed with businesses", async () => {
  const entries = [
    { name: "NAV", level: "state", url: "https://www.nav.no/", what: "Work and welfare", topics: ["work", "welfare"] },
    { name: "Forbrukerrådet", level: "state", url: "https://www.forbrukerradet.no/", what: "Consumer advice, complaints", topics: ["consumer"] },
    { name: "Bodø", level: "municipality", url: "https://bodo.kommune.no/", what: "Municipality" },
  ];
  const r = await findIntegration({ need: "consumer complaints" }, "https://vegvis.ai", { listings: [L()], publicEntries: entries });
  assert.match(r.public_services.label, /^Public service\. Unofficial listing maintained by VegvisAI/);
  assert.deepEqual(r.public_services.entries.map((e) => e.name), ["Forbrukerrådet"]);
  assert.ok(r.integrations.every((i) => !i.kind.startsWith("public")));
  const town = await findIntegration({ business: "Bodø" }, "", { publicEntries: entries });
  assert.deepEqual(town.public_services.entries.map((e) => e.official_source), ["https://bodo.kommune.no/"]);
  assert.equal((await findIntegration({ business: "SATS" }, "", { listings: [L()], publicEntries: entries })).public_services, undefined);
});

test("a business's own MCP is found with its own label and how_to_add, never called through VegvisAI", async () => {
  const own = { kind: "business_own", business: "Oda", domain: "oda.com", name: "oda-mcp", description: "Groceries.", mcp_url: "https://oda.com/mcp", sign_in: true,
    tools: [{ name: "get_cart", description: "Your cart.", writes: false }], listed_by: { name: "Kari" } };
  const r = await findIntegration({ business: "Oda" }, "https://vegvis.ai", { listings: [own] });
  const e = r.integrations[0];
  assert.match(e.label, /^Oda's own integration on oda\.com\. Listed on vegvis\.ai\/community by a customer/);
  assert.equal(e.usable_here, false);
  assert.equal(new URL(e.how_to_add.claude.link).searchParams.get("connectorUrl"), "https://oda.com/mcp");
  const real = globalThis.fetch; let called = false; globalThis.fetch = async () => { called = true; return Response.json({}); };
  try {
    const t = await integrationTools({ integration: "oda.com/oda-mcp" }, { listings: [own] });
    assert.deepEqual(t.tools_after_adding_directly.map((x) => x.name), ["get_cart"]);
    const u = await useIntegration({ integration: "oda.com/oda-mcp", tool: "get_cart" }, { listings: [own] });
    assert.equal(u.add_directly, "https://oda.com/mcp");
    assert.equal(called, false);
  } finally { globalThis.fetch = real; }
});

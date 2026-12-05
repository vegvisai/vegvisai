import { test } from "node:test";
import assert from "node:assert/strict";
import { findIntegration, integrationTools, useIntegration } from "../src/integrations.js";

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
    assert.ok((await useIntegration({ integration: "evil.example/x", tool: "a" }, { listings: [ML] })).error);
    assert.ok((await useIntegration({ integration: "morgenlevering.no/morgenlevering-community", tool: "../x" }, { listings: [ML] })).error);
    assert.ok(seen.every(([u, , r]) => u.startsWith("https://community.vegvis.ai/m/morgenlevering-community/public") && r === "manual"));
  } finally { globalThis.fetch = real; }
});

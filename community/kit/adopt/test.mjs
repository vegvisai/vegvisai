// node --test kit/adopt/test.mjs: the OAuth check and the adoption template.
import { test } from "node:test";
import assert from "node:assert/strict";
import { oauthCheck } from "./oauth-check.mjs";

test("the OAuth check passes a ready MCP and names what is missing", async () => {
  const good = async (u, init = {}) => {
    const s = String(u);
    if (s.endsWith("/mcp")) return new Response("{}", { status: 401, headers: { "www-authenticate": 'Bearer resource_metadata="https://mcp.b.no/.well-known/oauth-protected-resource"' } });
    if (s.endsWith("oauth-protected-resource")) return Response.json({ resource: "https://mcp.b.no/mcp", authorization_servers: ["https://login.b.no"] });
    if (s === "https://login.b.no/.well-known/oauth-authorization-server") return Response.json({ authorization_endpoint: "https://login.b.no/a", token_endpoint: "https://login.b.no/t", code_challenge_methods_supported: ["S256"], registration_endpoint: "https://login.b.no/r" });
    return new Response("", { status: 404 });
  };
  assert.ok((await oauthCheck("https://mcp.b.no/mcp", good)).every((c) => c.pass));
  const open = async (u) => (String(u).endsWith("/mcp") ? new Response("{}", { status: 200 }) : new Response("", { status: 404 }));
  const r = await oauthCheck("https://mcp.b.no/mcp", open);
  assert.ok(r.some((c) => !c.pass && /401/.test(c.name)));
});

test("the adopted Worker points to the business's login and sends the token only to its own API", async () => {
  const { default: worker } = await import("./template/worker.mjs");
  const prm = await (await worker.fetch(new Request("https://mcp.eksempelbakeri.no/.well-known/oauth-protected-resource"))).json();
  assert.deepEqual(prm.authorization_servers, ["https://login.eksempelbakeri.no"]);
  const call = (name, token) => worker.fetch(new Request("https://mcp.eksempelbakeri.no/mcp", { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: {} } }) }));
  const no = await call("my_orders");
  assert.equal(no.status, 401);
  assert.match(no.headers.get("www-authenticate"), /resource_metadata=/);
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (u, init) => { seen.push([String(u), init.headers.Authorization]); return Response.json([{ id: 1 }]); };
  try {
    const open = await (await call("opening_hours")).json();
    assert.equal(open.result.isError, undefined);
    const mine = await (await call("my_orders", "tok123")).json();
    assert.match(mine.result.content[0].text, /"label":"Official\. Made by Eksempel Bakeri AS/);
    assert.deepEqual(seen, [["https://api.eksempelbakeri.no/opening-hours", undefined], ["https://api.eksempelbakeri.no/orders", "Bearer tok123"]]);
  } finally { globalThis.fetch = real; }
});

#!/usr/bin/env node
// Checks whether an MCP on a business's own domain is ready for AI apps with the business's own sign-in
// (OAuth 2.1, as the MCP specification and Claude, ChatGPT and others use it).
//   node oauth-check.mjs https://mcp.business.no/mcp
// Reads only public metadata; signs in to nothing and sends no token.

// Where Claude and ChatGPT return after login, from their documentation (check it there; other apps have their own).
export const AI_APP_REDIRECTS = ["https://claude.ai/api/mcp/auth_callback", "https://chatgpt.com/connector_platform_oauth_redirect"];

export async function oauthCheck(mcpUrl, get = fetch) {
  const out = [];
  const ok = (name, pass, detail = "") => out.push({ name, pass: !!pass, detail: String(detail) });
  const load = async (u) => { try { const r = await get(u, { headers: { accept: "application/json" }, redirect: "manual" }); return r.ok ? await r.json() : null; } catch { return null; } };
  let mcp;
  try { mcp = new URL(mcpUrl); } catch { ok("The address is a URL", false, mcpUrl); return out; }
  ok("The MCP uses https", mcp.protocol === "https:", mcp.protocol);
  // 1. Without a token, the MCP answers 401 and says where its metadata is.
  let r;
  try { r = await get(mcp, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "__check__", arguments: {} } }), redirect: "manual" }); } catch (e) { ok("The MCP answers", false, e.message); return out; }
  const www = r.headers.get("www-authenticate") || "";
  ok("A call without a token gets 401", r.status === 401, r.status);
  const meta = /resource_metadata="([^"]+)"/.exec(www)?.[1] || `${mcp.origin}/.well-known/oauth-protected-resource`;
  ok("The 401 says where the resource metadata is (WWW-Authenticate)", /resource_metadata=/.test(www), www || "missing");
  // 2. Protected resource metadata (RFC 9728).
  const prm = await load(meta);
  ok("Protected resource metadata is published", prm, meta);
  const issuer = prm?.authorization_servers?.[0];
  ok("It names the authorization server", issuer, issuer || "authorization_servers missing");
  if (!issuer) return out;
  // 3. Authorization server metadata (RFC 8414, or OpenID Connect discovery).
  const iu = new URL(issuer);
  const path = iu.pathname.replace(/\/$/, "");
  const as = (await load(`${iu.origin}/.well-known/oauth-authorization-server${path}`)) || (await load(`${iu.origin}${path}/.well-known/openid-configuration`));
  ok("Authorization server metadata is published", as, issuer);
  if (!as) return out;
  ok("PKCE with S256 is supported", (as.code_challenge_methods_supported || []).includes("S256"), (as.code_challenge_methods_supported || []).join(", ") || "not stated");
  ok("The authorization code flow is supported", (as.response_types_supported || ["code"]).includes("code"));
  const dcr = !!as.registration_endpoint, cimd = as.client_id_metadata_document_supported === true;
  ok("AI apps can register themselves (dynamic registration or client ID metadata documents)", dcr || cimd, dcr ? "registration_endpoint" : cimd ? "client_id_metadata_document_supported" : `none: register these redirect addresses by hand: ${AI_APP_REDIRECTS.join(", ")}`);
  ok("Endpoints use https", [as.authorization_endpoint, as.token_endpoint].every((u) => String(u).startsWith("https://")), `${as.authorization_endpoint} ${as.token_endpoint}`);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = await oauthCheck(process.argv[2]);
  for (const c of res) console.log(`${c.pass ? "pass" : "FAIL"}  ${c.name}${c.detail ? `  (${c.detail})` : ""}`);
  const bad = res.filter((c) => !c.pass).length;
  console.log(bad ? `\n${bad} of ${res.length} checks failed.` : `\nAll ${res.length} checks passed: ready for AI apps with your own sign-in.`);
  process.exit(bad ? 1 : 0);
}

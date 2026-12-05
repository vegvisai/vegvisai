// An adopted MCP on the business's own domain (Cloudflare Worker). The AI app (Claude, ChatGPT, …) finds the
// business's own login through /.well-known/oauth-protected-resource, the member signs in there, and the app
// sends the access token with every call. The token goes only to the business's own API. Nobody else, not
// VegvisAI and not the community builder, is in the path.
//   /mcp                                    MCP (Streamable HTTP, JSON answers)
//   /.well-known/oauth-protected-resource    points to the business's authorization server (config.sign_in.issuer)
import { config, LABEL, requestToken } from "./runtime.mjs";
import { tools } from "./tools.mjs";

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
// Tools that need no sign-in may be called without a token; the rest answer 401 so the app starts the login.
const OPEN = new Set(config.open_tools || []);

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const resource = `${url.origin}/mcp`;
    if (url.pathname === "/.well-known/oauth-protected-resource" || url.pathname === "/.well-known/oauth-protected-resource/mcp") {
      return json({ resource, authorization_servers: [config.sign_in.issuer], scopes_supported: config.sign_in.scopes || [], bearer_methods_supported: ["header"] });
    }
    if (url.pathname !== "/mcp") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
    const challenge = { "www-authenticate": `Bearer resource_metadata="${url.origin}/.well-known/oauth-protected-resource"${config.sign_in.scopes?.length ? `, scope="${config.sign_in.scopes.join(" ")}"` : ""}` };
    const auth = request.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    const msg = await request.json().catch(() => null);
    if (!msg || Array.isArray(msg)) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "One JSON-RPC message per request" } }, 400);
    const toolCall = msg.method === "tools/call";
    if (!token && !(toolCall && OPEN.has(msg.params?.name)) && msg.method !== "initialize" && msg.method !== "tools/list") return json({ error: "invalid_token" }, 401, challenge);
    if (msg.id === undefined) return new Response(null, { status: 202 });
    const reply = (result) => json({ jsonrpc: "2.0", id: msg.id, result });
    if (msg.method === "initialize") return reply({ protocolVersion: msg.params?.protocolVersion || "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: config.name, version: config.version }, instructions: `${LABEL} ${config.instructions || ""}`.trim() });
    if (msg.method === "ping") return reply({});
    if (msg.method === "tools/list") return reply({ tools: Object.entries(tools).map(([n, t]) => ({ name: n, description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: !t.writes, destructiveHint: false, openWorldHint: true } })) });
    if (toolCall) {
      const tool = tools[msg.params?.name];
      if (!tool) return json({ jsonrpc: "2.0", id: msg.id, error: { code: -32602, message: "Unknown tool" } });
      try {
        const data = await requestToken.run({ token }, () => tool.run(msg.params.arguments || {}));
        return reply({ content: [{ type: "text", text: JSON.stringify({ label: LABEL, data }) }] });
      } catch (e) {
        return reply({ content: [{ type: "text", text: String(e.message || e) }], isError: true });
      }
    }
    return json({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "Method not found" } });
  },
};

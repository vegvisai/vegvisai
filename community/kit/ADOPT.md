# Adopt a community integration (for businesses)

A customer has built an unofficial integration for your business on [vegvis.ai/community](https://vegvis.ai/community/). You decide what happens to it. You can leave it, ask for changes, have it removed, or take it over and run it yourself with **your own sign-in**. This guide is for the last choice.

What you get: the same tools, on your own domain, with your own login page. The member signs in with you, the AI app (Claude, ChatGPT and others) gets a token from you, and the token goes only to your own API. Nobody else is in the path: not the developer, not VegvisAI. Booking, ordering and other changes can then happen safely through the AI, because you control the sign-in and what each token may do.

An afternoon for a developer who knows your API and your login.

## 1. What you need

- An OAuth 2.1 sign-in, which most identity services have: Auth0, Microsoft Entra ID, Keycloak, Amazon Cognito, Okta, or Signicat and Criipto for BankID. It must support the authorization code flow with PKCE (S256).
- AI apps must be able to register: dynamic client registration or client ID metadata documents. If not, register their return addresses by hand (Claude: `https://claude.ai/api/mcp/auth_callback`; ChatGPT: see OpenAI's documentation for connectors).
- An API that accepts your access token as `Authorization: Bearer <token>`.

## 2. Make it yours

1. Copy the folder `adopt/template/` from this kit.
2. Copy the community integration's `tools.mjs` into it. It runs unchanged; point its calls at your own API in `mcp.config.json` (`api_base`, `allowed_host`).
3. Fill in `mcp.config.json`: your name and domain, `sign_in.issuer` (your authorization server), `sign_in.scopes`, and `open_tools` for the tools that need no sign-in.
4. Change the route in `wrangler.jsonc` to your own domain, for example `mcp.yourbusiness.no`, and run `npx wrangler deploy` (Cloudflare Workers). Another host works too: `worker.mjs` is a plain `fetch` handler.

## 3. Check it

```
node adopt/oauth-check.mjs https://mcp.yourbusiness.no/mcp
```

It checks the 401 answer, your protected resource metadata, your authorization server metadata, PKCE and registration, and says what is missing. It reads only public metadata.

## 4. Tell VegvisAI

Open a pull request or write to contact@vegvis.ai with the address of your MCP. When it passes the check, it is listed as **your own** integration. You choose whether the community version stays, marked unofficial, or is removed. VegvisAI takes no fee for this, and your listing is never placed above or below anyone else's.

## The rules that come with the code

- The token is used only for your own API, never stored and never logged.
- Writes must be declared in `mcp.config.json` (method, path, what it does); anything else is refused.
- Tools return only the fields a question needs.
- Ask the member before anything that changes an order, a booking or an account. Payment stays on your own payment page.

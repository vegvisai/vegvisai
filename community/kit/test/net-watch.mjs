// Loaded with `node --import` by builder-test.mjs. Wraps fetch, the only way
// server.mjs reaches the network, and logs every outgoing call to a file:
// the host, the path, and whether the marked sign-in was in a header or the URL.
// Never logs the sign-in itself.

import { appendFileSync } from "node:fs";

const LOG = process.env.NET_WATCH_LOG;
const MARK = process.env.NET_WATCH_MARK;
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
  const headersWithMark = [...headers].filter(([, v]) => MARK && v.includes(MARK)).map(([k]) => k.toLowerCase());
  const entry = {
    host: url.hostname,
    protocol: url.protocol,
    path: url.pathname,
    mark_in_url: Boolean(MARK && url.href.includes(MARK)),
    mark_in_headers: headersWithMark,
    mark_in_body: Boolean(MARK && typeof init.body === "string" && init.body.includes(MARK)),
    redirect: init.redirect || "follow",
  };
  if (LOG) appendFileSync(LOG, JSON.stringify(entry) + "\n");
  return realFetch(input, init);
};

// Your tools. The only file you write yourself.
//
// Rules (06-plan/community-mcp.md):
// - Reach the network only with api() from runtime.mjs. No fetch, no other modules.
// - Rule 7: build every answer from an allow-list of fields. Never return the
//   business's raw answer. No names, phone numbers, e-mail, payment ids.
// - Rule 8: compute sums and counts here with sum(), and return them as fields.
// - No tool takes a password, key or token as a parameter.
// - Read only. Link to the business's own page for ordering and paying.

import { api, cached, config, sum } from "./runtime.mjs";

// Allow-list: add a field only when a question needs it.
const order = (o = {}) => ({
  date: o.date,
  status: o.status,
  items: (o.lines || []).map((l) => ({ name: l.name, quantity: l.quantity, price: l.price })),
  total: o.total,
});

export const tools = {
  opening_hours: {
    description: `Opening hours of ${config.business}. No sign-in.`,
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: async () => cached("hours", () => api("/opening-hours")),
  },
  my_orders: {
    description: `Your own orders at ${config.business}, newest first, with sums computed by the tool. Uses your own sign-in. Read only.`,
    inputSchema: {
      type: "object",
      properties: { limit: { type: "integer", minimum: 1, maximum: 50, default: 10 } },
      additionalProperties: false,
    },
    run: async ({ limit = 10 }) => {
      const list = (await api("/orders", { signedIn: true })).map(order).slice(0, limit);
      return { orders_shown: list.length, sum_total: sum(list.map((o) => o.total)), orders: list };
    },
  },
};

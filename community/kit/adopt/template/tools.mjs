// Example only: replace with the community MCP's tools.mjs (it runs unchanged).
import { api, config } from "./runtime.mjs";
export const tools = {
  opening_hours: {
    description: `Opening hours of ${config.business}. No sign-in.`,
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: async () => api("/opening-hours"),
  },
  my_orders: {
    description: `Your own orders at ${config.business}. Uses your sign-in.`,
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: async () => api("/orders", { signedIn: true }),
  },
};

import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "learn-mcp-step-02",
    compatibilityDate: "2026-12-30",
    entrypoint,
    // Where the notes are stored.
    env: { NOTES: bindings.kv({ id: "b3a18314e0b1491f97b0403bc0e00d66" }) },
    // Keep the Worker's console output in Cloudflare's dashboard.
    observability: { enabled: true, logs: { enabled: true } },
  },
});

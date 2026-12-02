import { defineConfig, sessionDrivers } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";

export default defineConfig({
  output: "server",
  markdown: { syntaxHighlight: false },
  adapter: cloudflare({
    configPath: process.env.WRANGLER_CONFIG || "./wrangler.json",
    imageService: "passthrough",
    prerenderEnvironment: "node",
    remoteBindings: false,
  }),
  integrations: [react()],
  session: { driver: sessionDrivers.lruCache() },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "base-uri 'none'",
        "object-src 'none'",
        "form-action 'self'",
        "connect-src 'self'",
        "font-src 'self'",
        "img-src 'self' data: blob:",
      ],
    },
  },
});

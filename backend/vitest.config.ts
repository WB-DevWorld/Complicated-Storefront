import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  // measuring.test.ts and service.test.ts read the shop's own rules, also where the shop's packages aren't installed.
  resolve: { alias: { zod: fileURLToPath(new URL("node_modules/zod", import.meta.url)) } },
  test: { dir: "tests", testTimeout: 20_000, hookTimeout: 60_000 },
})

import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({ resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } }, test: { globalSetup: "tests/static.ts", testTimeout: 30_000, hookTimeout: 90_000 } })

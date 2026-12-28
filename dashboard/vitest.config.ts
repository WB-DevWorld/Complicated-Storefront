import { fileURLToPath } from "node:url"
import { configDefaults, defineConfig } from "vitest/config"

// tests/cycle needs the practice system of tests/cycle/run.sh in the shop's folder.
// tests/everything needs a real Medusa and every part built (docs/engineering/TESTING.md).
const exclude = [...configDefaults.exclude, ...(process.env.CYCLE ? [] : ["tests/cycle/**"]), ...(process.env.EVERYTHING ? [] : ["tests/everything/**"])]
export default defineConfig({ resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } }, test: { exclude, globalSetup: "tests/static.ts", testTimeout: 30_000, hookTimeout: 90_000 } })

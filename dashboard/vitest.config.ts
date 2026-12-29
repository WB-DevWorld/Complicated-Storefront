import { fileURLToPath } from "node:url"
import { configDefaults, defineConfig } from "vitest/config"

// tests/cycle needs the practice system of tests/cycle/run.sh in the shop's folder.
// tests/everything needs a real Medusa and every part built (docs/engineering/TESTING.md).
const exclude = [...configDefaults.exclude, ...(process.env.CYCLE ? [] : ["tests/cycle/**"]), ...(process.env.EVERYTHING ? [] : ["tests/everything/**"])]
// A page answers in its own time on a busy computer. Without this, `expect.poll` gives up after one second.
export default defineConfig({ resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } }, test: { exclude, globalSetup: "tests/static.ts", expect: { poll: { timeout: 10_000 } }, testTimeout: 30_000, hookTimeout: 90_000 } })

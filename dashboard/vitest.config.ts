import { fileURLToPath } from "node:url"
import { configDefaults, defineConfig } from "vitest/config"

// tests/cycle needs the practice system of tests/cycle/run.sh in the shop's folder.
const exclude = process.env.CYCLE ? configDefaults.exclude : [...configDefaults.exclude, "tests/cycle/**"]
export default defineConfig({ resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } }, test: { exclude, globalSetup: "tests/static.ts", testTimeout: 30_000, hookTimeout: 90_000 } })

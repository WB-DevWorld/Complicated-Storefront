import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  // Some tests read the shop's own rules, and messages.test.ts its letter, also where the shop's packages aren't installed.
  resolve: { alias: { ...Object.fromEntries(["zod", "nodemailer"].map((name) => [name, fileURLToPath(new URL(`node_modules/${name}`, import.meta.url))])), "next/headers": fileURLToPath(new URL("tests/no-next.ts", import.meta.url)), "@/": fileURLToPath(new URL("../src/", import.meta.url)) } },
  test: { dir: "tests", testTimeout: 20_000, hookTimeout: 60_000 },
})

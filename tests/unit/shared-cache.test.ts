import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { openStore } from "@/lib/shared-cache"
import type { Kept } from "@/settings/on-demand"
import { pretendRedis } from "../pretend-redis"

const kept: Kept = { line: "one", asked: 5, one: { id: "a", at: 7, tag: "t", print: "p", record: { id: "a", name: "Käse 🧀" }, others: [], names: [] } }
const open: { close: () => void }[] = []
const store = (more: Partial<Parameters<typeof openStore>[0]>) => { const s = openStore({ key: "test-only", ...more }); open.push(s); return s }
const soon = async <T,>(look: () => Promise<T | null>) => { for (let i = 0; i < 100; i++) { const x = await look(); if (x) return x; await new Promise((r) => setTimeout(r, 20)) } return null }
beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}) })
afterEach(() => { for (const s of open.splice(0)) s.close(); vi.restoreAllMocks() })

it("gives another server what one put there, and nothing to a server with another key", async () => {
  const redis = await pretendRedis(), one = store({ cache: redis.url }), two = store({ cache: redis.url }), stranger = store({ cache: redis.url, key: "another" })
  await soon(async () => { await one.keep("a", kept); return redis.kept.size || null })
  expect(await soon(() => two.shared("a"))).toEqual(kept); expect(await stranger.shared("a")).toBeNull(); expect(await two.shared("b")).toBeNull()
  // What somebody changed or put under another name counts for nothing.
  const [[name, text]] = [...redis.kept] as [[string, string]]
  redis.kept.set(name, text.replace("Käse", "Kuss")); expect(await two.shared("a")).toBeNull()
  redis.kept.set(name.replace(/:a$/, ":b"), text); expect(await two.shared("b")).toBeNull()
  redis.kept.set(name, "{}"); expect(await two.shared("a")).toBeNull()
  await redis.stop()
})
it("lets nobody wait long for a cache that hangs, and then nobody at all for a while", async () => {
  const redis = await pretendRedis(), s = store({ cache: redis.url }); await soon(async () => { await s.keep("a", kept); return s.shared("a") })
  redis.state.mode = "hangs"; let start = performance.now(); expect(await s.shared("a")).toBeNull(); expect(performance.now() - start).toBeLessThan(600)
  start = performance.now(); for (let i = 0; i < 100; i++) await s.shared("a"); expect(performance.now() - start).toBeLessThan(100)
  await redis.stop()
})
it("takes nonsense, no cache and one that goes away for an empty one", async () => {
  const redis = await pretendRedis(), s = store({ cache: redis.url }), none = store({ cache: "redis://127.0.0.1:1" }), without = store({}); await soon(async () => { await s.keep("a", kept); return s.shared("a") })
  redis.state.mode = "nonsense"; expect(await s.shared("a")).toBeNull()
  await redis.stop(); await new Promise((r) => setTimeout(r, 50))
  for (const x of [s, none, without]) { expect(await x.shared("a")).toBeNull(); await x.keep("a", kept); expect(await x.last("a")).toBeNull() }
})
it("keeps each shop in a file of its own beside the copy, and takes a broken one for none", async () => {
  const copy = join(mkdtempSync(join(tmpdir(), "cache-")), "settings.json"), s = store({ copy }); await s.keep("a", kept); await s.keepList({ line: "one", shops: [] })
  expect(readdirSync(`${copy}.shops`).sort()).toEqual(["_list.json", "a.json"]); expect(JSON.parse(readFileSync(`${copy}.shops/a.json`, "utf8"))).toEqual(kept)
  expect(await store({ copy }).last("a")).toEqual(kept); expect(await s.shared("a")).toBeNull(); expect(await s.readList()).toEqual({ line: "one", shops: [] })
  writeFileSync(`${copy}.shops/a.json`, '{"line":'); expect(await s.last("a")).toBeNull()
})

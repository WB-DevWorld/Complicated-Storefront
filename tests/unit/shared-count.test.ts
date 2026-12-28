import { createServer } from "node:net"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { followLimits, forgetStore, togetherAtMost } from "@/lib/shared-count"
import { pretendRedis } from "../pretend-redis"

const MINUTE = 60_000, stops: (() => Promise<void>)[] = [], wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
let said: string[] = []
beforeEach(() => { vi.stubEnv("SESSION_SECRET", "test-only"); said = []; for (const way of ["log", "error"] as const) vi.spyOn(console, way).mockImplementation((x) => { said.push(String(x)) }) })
afterEach(async () => { forgetStore(); for (const s of stops.splice(0)) await s(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

/** Each stands for a copy of the shop: a count of its own, and the one store they all ask. */
const copies = (n: number, name = "form", window = MINUTE) => Array.from({ length: n }, () => togetherAtMost(name, window))
const shared = async () => { const redis = await pretendRedis(); stops.push(redis.stop); vi.stubEnv("LIMITS_URL", redis.url); await ready(redis); return redis }
/** Until the connection stands: a copy that has none counts alone. */
async function ready(redis: Awaited<ReturnType<typeof pretendRedis>>) { followLimits(); const probe = togetherAtMost(`probe-${Math.random()}`, MINUTE), had = redis.kept.size; for (let i = 0; i < 200 && redis.kept.size === had; i++) { await probe(`p${i}`, 1); await wait(20) } expect(redis.kept.size).toBeGreaterThan(had) }
/** Asks in turn, as a router that spreads the visitors would. How many were let through. */
async function through(all: ReturnType<typeof copies>, key: string, most: number, times: number) { let fine = 0; for (let i = 0; i < times; i++) if (await all[i % all.length]!(key, most)) fine++; return fine }

it("lets a visitor do no more with 17 copies than with one", async () => {
  await shared(); const all = copies(17)
  expect(await through(all, "north|192.0.2.1", 60, 400)).toBe(60)
  expect(await through(all, "north|192.0.2.2", 60, 30)).toBe(30); expect(await through(copies(2, "read"), "north|192.0.2.1", 60, 10)).toBe(10)
})
it("holds when everything comes at the same moment", async () => {
  await shared(); const all = copies(17)
  expect((await Promise.all(Array.from({ length: 170 }, (_, i) => all[i % 17]!("v", 5)))).filter(Boolean)).toHaveLength(5)
})
it("starts again when the time is over, and never keeps a count without an end", async () => {
  const redis = await shared(), all = copies(3, "form", 1000)
  expect(await through(all, "v", 4, 9)).toBe(4); expect([...redis.kept.keys()].filter((k) => !redis.ends.has(k))).toEqual([])
  await wait(1050); expect(await through(all, "v", 4, 9)).toBe(4)
})
it("keeps nothing in the store that names a visitor, and shares nothing with another environment", async () => {
  const redis = await shared(), all = copies(2, "newsletter-address")
  expect(await through(all, "north|ama@example.test", 2, 6)).toBe(2)
  expect(JSON.stringify([...redis.kept])).not.toMatch(/ama|north|newsletter/)
  vi.stubEnv("SESSION_SECRET", "another"); expect(await through(copies(2, "newsletter-address"), "north|ama@example.test", 2, 6)).toBe(2)
})
it("goes on with each copy's own count when the store goes away, and joins again when it is back", { timeout: 20_000 }, async () => {
  const redis = await shared(), all = copies(3), port = Number(new URL(redis.url).port)
  expect(await through(all, "a", 5, 30)).toBe(5)
  await redis.stop(); await wait(50)
  // Nobody is shut out, and no copy lets through more than one copy ever did.
  expect(await through(all, "b", 5, 60)).toBe(15); expect(said.join()).toContain("limits_store_failed")
  const back = await pretendRedis(port); stops.push(back.stop); await ready(back)
  expect(await through(all, "c", 5, 30)).toBe(5)
})
it("lets nobody wait long for a store that hangs, and takes nonsense for no answer", async () => {
  const redis = await shared(), all = copies(2)
  redis.state.mode = "nonsense"; expect(await through(all, "a", 5, 8)).toBe(8)
  forgetStore(); redis.state.mode = "works"; await ready(redis)
  redis.state.mode = "hangs"; let start = performance.now(); expect(await all[0]!("b", 5)).toBe(true); expect(performance.now() - start).toBeLessThan(600)
  start = performance.now(); expect(await through(all, "c", 100, 100)).toBe(100); expect(performance.now() - start).toBeLessThan(100)
})
it("counts alone without a store, with one that nobody finds, and with an address that can't be read", async () => {
  const free = createServer().listen(0, "127.0.0.1"); await new Promise((r) => free.once("listening", r)); const { port } = free.address() as { port: number }; await new Promise((r) => free.close(r))
  for (const url of ["", `redis://127.0.0.1:${port}`, "not an address with a password"]) {
    forgetStore(); vi.stubEnv("LIMITS_URL", url); expect(await through(copies(2), "v", 3, 20), url).toBe(6)
  }
  expect(said.join()).not.toContain("password")
  forgetStore(); vi.stubEnv("LIMITS_URL", "redis://127.0.0.1:1"); vi.stubEnv("SESSION_SECRET", undefined); expect(await through(copies(2), "v", 3, 20)).toBe(6)
})
it("doesn't ask the store about a visitor who is over in this copy alone", async () => {
  const redis = await shared(), [one] = copies(1); await through([one!], "v", 5, 6); const asked = redis.state.asked
  expect(await through([one!], "v", 5, 500)).toBe(0); expect(redis.state.asked).toBe(asked)
})

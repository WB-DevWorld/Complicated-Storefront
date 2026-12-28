/**
 * The same number of shops when a server loads one at a time (SETTINGS_ON_DEMAND): how long it answers nobody, what it
 * keeps in memory, how long the first visitor of a shop waits, and how soon a published change is there. By hand, never
 * in the checks, because the times are this computer's: pnpm test:scale one-shop. With the real Redis when REDIS names
 * the program (such as /usr/bin/redis-server), otherwise with the pretend one. What it said:
 * docs/architecture/PUBLISHED-SETTINGS.md.
 */
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { createServer } from "node:net"
import { once } from "node:events"
import { monitorEventLoopDelay } from "node:perf_hooks"
import { setFlagsFromString } from "node:v8"
import { runInNewContext } from "node:vm"
import { Worker } from "node:worker_threads"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { asksOf, loadEach } from "@/lib/on-demand"
import { merge } from "@/lib/published"
import { openStore } from "@/lib/shared-cache"
import { pretendRedis } from "../pretend-redis"

const NUMBERS = (process.env.SHOPS ?? "1000,5000").split(",").map(Number), ms = (x: number) => `${x < 10 ? x.toFixed(1) : Math.round(x)} ms`
setFlagsFromString("--expose_gc"); const gc = runInNewContext("gc") as () => void
const memory = async () => { for (let i = 0; i < 3; i++) { gc(); await new Promise((r) => setTimeout(r, 50)) } return process.memoryUsage().heapUsed / 1e6 }
/** How long the work took, and the longest time in it in which this process did nothing else. */
async function timed<T>(work: () => Promise<T>) {
  const gaps = monitorEventLoopDelay({ resolution: 1 }); gaps.enable(); await new Promise((r) => setTimeout(r, 20)); gaps.reset()
  const start = performance.now(), result = await work(), took = performance.now() - start; await new Promise((r) => setTimeout(r, 20)); gaps.disable()
  return { result, took, blocked: gaps.max / 1e6 }
}
let redis: ChildProcess | undefined, pretend: Awaited<ReturnType<typeof pretendRedis>> | undefined, cache: string, port = 0
beforeAll(async () => {
  if (!process.env.REDIS) { pretend = await pretendRedis(); cache = pretend.url; return }
  const free = createServer().listen(0, "127.0.0.1"); await once(free, "listening"); port = (free.address() as { port: number }).port; free.close(); await once(free, "close")
  redis = spawn(process.env.REDIS, ["--port", String(port), "--bind", "127.0.0.1", "--save", "", "--appendonly", "no"], { stdio: ["ignore", "pipe", "inherit"] }); cache = `redis://127.0.0.1:${port}`
  for await (const line of redis.stdout!) if (String(line).includes("Ready to accept")) break
})
afterAll(async () => { if (redis) { const gone = once(redis, "exit"); redis.kill(); await gone } await pretend?.stop(); vi.unstubAllEnvs() })

it.each(NUMBERS)("%i shops, one at a time", { timeout: 300_000 }, async (n) => {
  vi.stubEnv("MEDUSA_URL", "https://medusa.example"); vi.stubEnv("SETTINGS_KEY", "test-only"); vi.stubEnv("SETTINGS_MAY_SELL", "*"); for (let i = 0; i < n; i++) vi.stubEnv(`BRAND_${i}_MEDUSA_KEY`, "pk_test")
  const board = new Worker(new URL("./many-shops.mjs", import.meta.url), { workerData: n }), [{ port, size }] = await once(board, "message") as [{ port: number; size: number }]
  const tell = async (m: object) => { board.postMessage(m); return (await once(board, "message"))[0] as { asked: number } }
  const store = openStore({ key: `test-${n}`, cache }), other = openStore({ key: `test-${n}`, cache }), url = `http://127.0.0.1:${port}`
  const server = (s: typeof store) => loadEach({ asks: asksOf(url, "test"), store: s, file: [], pictures: async () => {} })
  await new Promise((r) => setTimeout(r, 300))
  const host = (i: number) => `brand-${i}.example`, say = (what: string, x: { took: number; blocked: number }) => console.log(`  ${what}: ${ms(x.took)}, answers nobody for at most ${ms(x.blocked)}`)
  console.log(`${n} shops, ${(size / 1000).toFixed(1)} KB a record, ${redis ? "the real Redis" : "a pretend Redis"}`)

  const empty = await memory(), one = server(store)
  say("start, with the list of all shops", await timed(one.start))
  console.log(`  the list in memory: ${(await memory() - empty).toFixed(1)} MB`)
  const opened = await timed(() => one.each.at(host(7), "/gh/en")); say("the first visitor of a shop", opened); expect(opened.result[0]!.name).toBe("Brand 7")
  const many = await timed(() => Promise.all(Array.from({ length: 200 }, () => one.each.at(host(8), "/gh/en")))); say("200 first visitors of one shop together", many); expect((await tell({})).asked).toBe(2)
  say("10,000 invented host names", await timed(async () => { for (let i = 0; i < 10_000; i++) expect(await one.each.at(`made-up-${i}.example`, "/")).toEqual([]) })); expect((await tell({})).asked).toBe(2)

  const busy = Math.min(n, 1000)
  say(`${busy} shops opened, 50 at a time`, await timed(async () => { for (let i = 0; i < busy; i += 50) await Promise.all(Array.from({ length: 50 }, (_, k) => one.each.at(host(i + k), "/gh/en"))) }))
  const full = await memory(); console.log(`  with ${one.each.held().length} in memory: ${(full - empty).toFixed(1)} MB, ${((full - empty) * 1000 / busy).toFixed(0)} KB a shop`)
  await tell({ publish: 7, name: "Changed" })
  say("one shop published, from the question to seen (and up to 15 s until the question)", await timed(async () => { await one.round(); for (let i = 0; one.each.find("brand-7")?.name !== "Changed"; i++) { expect(i).toBeLessThan(500); await new Promise((r) => setTimeout(r, 2)) } }))
  await new Promise((r) => setTimeout(r, 200))
  const two = server(other), before = (await tell({})).asked; await two.start()
  say("a second server, a shop from the cache", await timed(() => two.each.at(host(9), "/gh/en"))); expect((await tell({})).asked).toBe(before)
  if (redis) console.log(`  Redis: ${/used_memory_human:(\S+)/.exec(execFileSync("redis-cli", ["-p", String(new URL(cache).port), "info", "memory"], { encoding: "utf8" }))![1]}`)

  const raw: unknown[] = []; for (let i = 0; i < n; i += 20) raw.push(...(await asksOf(url, "test").shops({ shops: Object.fromEntries(Array.from({ length: 20 }, (_, k) => [`brand-${i + k}`, ""])), drafts: {} })).shops.map((x) => x.record))
  const all = JSON.stringify({ storefronts: raw, drafts: raw }), old = performance.now(), { list } = merge([], [], JSON.parse(all), "https://preview.example")
  console.log(`  without SETTINGS_ON_DEMAND, after every change: ${(all.length / 1e6).toFixed(1)} MB, answers nobody for ${ms(performance.now() - old)}`); expect(list).toHaveLength(2 * n)
  store.close(); other.close(); await board.terminate()
})

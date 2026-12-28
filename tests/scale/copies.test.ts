/**
 * What one visitor may do when several copies of the built shop answer: with a store that they share (LIMITS_URL),
 * while that store hangs, is gone and is back, and without one. By hand, never in the checks, with the real Redis:
 *   pnpm build && REDIS=/usr/bin/redis-server pnpm test:scale copies
 * COPIES sets how many (5). What it said: docs/quality/LOAD-TESTS.md.
 */
import { type ChildProcess, spawn } from "node:child_process"
import { once } from "node:events"
import { request } from "node:http"
import { afterAll, beforeAll, expect, it } from "vitest"
import { at, FIRST, manyShops, pause } from "./machine"

const COPIES = Number(process.env.COPIES ?? 5), PORT = 3490, FORMS = 60, program = process.env.REDIS
let redis: ChildProcess | undefined, shops: Awaited<ReturnType<typeof manyShops>>
async function startRedis() {
  redis = spawn(program!, ["--port", String(PORT), "--bind", "127.0.0.1", "--save", "", "--appendonly", "no"], { stdio: ["ignore", "pipe", "inherit"] })
  for await (const line of redis.stdout!) if (String(line).includes("Ready to accept")) break
}
async function stopRedis() { if (redis && redis.exitCode === null && !redis.signalCode) { const gone = once(redis, "exit"); redis.kill("SIGCONT"); redis.kill("SIGKILL"); await gone } }
beforeAll(async () => { if (!program) throw new Error("REDIS must name the program, such as /usr/bin/redis-server"); await startRedis() })
afterAll(async () => { await shops?.stop(); await stopRedis() })

/** One form of a visitor, to one copy, as our router passes it on. */
const form = (visitor: string, port: number) => new Promise<{ status: number; ms: number }>((done, failed) => {
  const began = performance.now()
  const r = request({ host: "127.0.0.1", port, method: "POST", path: "/gh/en/newsletter/join", headers: { host: "load-0.example", origin: "http://load-0.example", "x-forwarded-for": visitor, "content-type": "application/x-www-form-urlencoded", "content-length": "0" } }, (a) => { a.resume(); a.on("end", () => done({ status: a.statusCode!, ms: performance.now() - began })) })
  r.on("error", failed); r.setTimeout(30_000, () => r.destroy(new Error("no answer"))); r.end()
})
/** So many forms of one visitor, spread over all copies. Nothing but a page or "wait a minute" may come back. */
async function flood(visitor: string, together = 10) {
  const all: { status: number; ms: number }[] = [], many = FORMS * COPIES + 50
  for (let i = 0; i < many; i += together) all.push(...await Promise.all(Array.from({ length: Math.min(together, many - i) }, (_, k) => form(visitor, FIRST + (i + k) % COPIES))))
  expect(all.filter((a) => a.status >= 500)).toEqual([])
  const times = all.map((a) => a.ms), passed = all.filter((a) => a.status !== 429).length
  return { let: passed, line: `${passed} of ${many} let through, half within ${at(times, 0.5).toFixed(0)} ms, 99 of 100 within ${at(times, 0.99).toFixed(0)} ms, longest ${Math.max(...times).toFixed(0)} ms` }
}

it(`${COPIES} copies that share their count`, { timeout: 300_000 }, async () => {
  shops = await manyShops({ shops: 1, each: 50, copies: COPIES, more: { LIMITS_URL: `redis://127.0.0.1:${PORT}` } })
  for (let i = 0; i < 20 * COPIES; i++) await form(`198.51.100.${i % 20 + 1}`, FIRST + i % COPIES)
  const together = await flood("192.0.2.1"); console.log(`  the store works: ${together.line}`); expect(together.let).toBe(FORMS)
  const atOnce = await flood("192.0.2.2", 100); console.log(`  the same, 100 at a time: ${atOnce.line}`); expect(atOnce.let).toBe(FORMS)
  expect((await form("192.0.2.3", FIRST)).status).not.toBe(429)

  redis!.kill("SIGSTOP")
  const hangs = await flood("192.0.2.4"); console.log(`  the store hangs: ${hangs.line}`); expect(hangs.let).toBe(FORMS * COPIES)
  await stopRedis(); await pause(500)
  const gone = await flood("192.0.2.5"); console.log(`  the store is gone: ${gone.line}`); expect(gone.let).toBe(FORMS * COPIES)
  expect((await shops.page(0, "/products")).status).toBe(200)

  await startRedis(); await pause(11_000)
  const back = await flood("192.0.2.6"); console.log(`  the store is back, empty: ${back.line}`); expect(back.let).toBe(FORMS)
  for (const c of shops.copies) { expect(c.ended()).toBeNull(); expect(c.log()).toContain("limits_store_failed"); expect(c.log()).not.toMatch(/192\.0\.2\.|198\.51\.100\./) }
  await shops.stop()
})
it(`${COPIES} copies without a store`, { timeout: 300_000 }, async () => {
  shops = await manyShops({ shops: 1, each: 50, copies: COPIES })
  for (let i = 0; i < 20 * COPIES; i++) await form(`198.51.100.${i % 20 + 1}`, FIRST + i % COPIES)
  const alone = await flood("192.0.2.1"); console.log(`  ${alone.line}`); expect(alone.let).toBe(FORMS * COPIES)
})

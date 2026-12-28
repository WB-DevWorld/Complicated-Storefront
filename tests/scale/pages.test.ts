/**
 * How many pages a second one copy of the shop makes, with very many shops in its settings. By hand, never in the
 * checks, because the numbers are this computer's: pnpm build, then pnpm test:scale pages.
 *   RATES=10,20,30 SECONDS=15   pages a second, one step after the other. It stops after the first step that fails
 *   COPIES=2                    two processes of the shop, asked in turn
 *   SHOPS=1000 EACH=500 VISITED=50   shops in the settings, products in each, and how many shops are visited
 *   FRESH=0.3                   the share of visitors without the shop's cookie, whom the shop turns away first
 *   ONLY=list                   one kind of page: home, list, product or search
 *   HEAP=256                    MB that a copy may use for its own objects, as in the image
 * What it said: docs/quality/LOAD-TESTS.md. Never at a real address.
 *
 * A step passes when 95 of 100 visitors had their page within a second and nothing went wrong. Somebody who was asked to
 * come back a moment later had no page, so they count among the other five.
 */
import { afterAll, beforeAll, expect, it } from "vitest"
import { machine, manyShops, memoryOf, watch } from "./machine"

const { env } = process, number = (name: string, usual: number) => Number(env[name] ?? usual)
const RATES = (env.RATES ?? "10,15,20,25,30,40,50").split(",").map(Number), SECONDS = number("SECONDS", 15), COPIES = number("COPIES", 1), SHOPS = number("SHOPS", 1000), EACH = number("EACH", 500), VISITED = number("VISITED", 50), FRESH = number("FRESH", 0.3), GOAL = 500

let on: Awaited<ReturnType<typeof manyShops>>
beforeAll(async () => { on = await manyShops({ shops: SHOPS, each: EACH, copies: COPIES, heap: number("HEAP", 256), ms: number("MEDUSA_MS", 30) }) }, 120_000)
afterAll(() => on?.stop())

it(`serves ${SHOPS} shops at a rising rate, and never shows one shop's goods in another`, async () => {
  // Every visited shop once in every copy first: how long a first visitor waits is measured in products.test.ts.
  for (let i = 0; i < COPIES; i++) for (let s = 0; s < VISITED; s++) expect((await on.page(s, "", 3410 + i)).status).toBe(200)
  await on.send({ rate: 5 * COPIES, seconds: 6, visited: VISITED, fresh: 0 })
  const lines: string[] = [], wrong: object[] = []
  let best: { rate: number; cpu: number } | null = null
  for (const rate of RATES) {
    const pids = Object.fromEntries([...on.copies.map((c, i) => [`shop ${i + 1}`, c.pid] as const), ["Medusa", on.medusa.pid]])
    await on.counts()
    const { result: r, cpu, others, seconds, load } = await watch(pids, () => on.send({ rate, seconds: SECONDS, visited: VISITED, fresh: FRESH, ...(env.ONLY ? { only: env.ONLY } : {}) })), asked = Object.values(await on.counts()).reduce((a, b) => a + b, 0)
    const shop = Object.entries(cpu).filter(([k]) => k !== "Medusa").reduce((n, [, s]) => n + s, 0), made = shop / Math.max(1, r.served), passed = r.within / r.asked >= 0.95 && !Object.keys(r.wrong).length
    lines.push(`| ${rate} | ${r.served} | ${r.turned} | ${(r.within / r.asked * 100).toFixed(1)}% | ${r.p50} / ${r.p95} / ${r.p99} | ${Object.entries(r.kinds).map(([k, t]) => `${k} ${t.p50}/${t.p95}`).join(", ")} | ${(made * 1000).toFixed(1)} ms | ${(shop / seconds).toFixed(2)} | ${on.copies.map((c) => (c.ended() ? "ended" : `${memoryOf(c.pid).now} (${memoryOf(c.pid).most})`)).join(", ")} | ${(asked / Math.max(1, r.served)).toFixed(1)} | ${others.toFixed(1)}; ${load.toFixed(1)} | ${passed ? "passed" : "no"} |`)
    if (r.latest > 250) lines.push(`The asking program itself was up to ${r.latest} ms late in the step above, so its times are too long.`)
    if (Object.keys(r.wrong).length) { wrong.push(r.wrong); lines.push(`Went wrong at ${rate}: ${JSON.stringify(r.wrong)}`) }
    if (!passed) break
    best = { rate, cpu: made }
  }
  console.log([`${machine()}. ${COPIES} ${COPIES === 1 ? "copy" : "copies"}, ${SHOPS} shops with ${EACH} products each, ${VISITED} of them visited, ${FRESH * 100}% of visitors new. MEASURED:`, "",
    "| Pages a second asked for | Served | Turned away | Served within a second, of all | ms: middle / 95% / 99% | By page: middle/95% | Processor time for a page | Cores the shop used | Memory now (most), MB | Questions to Medusa for a page | Other work: this many cores; load | |", "|---|---|---|---|---|---|---|---|---|---|---|---|", ...lines, "",
    best ? `CALCULATED from the highest step that passed, and from nothing else: ${GOAL} pages a second need ${Math.ceil(GOAL / best.rate) * COPIES} copies of the shop like ${COPIES === 1 ? "this one" : "these"}, and ${(GOAL * best.cpu).toFixed(0)} cores for the pages alone.` : "No step passed."].join("\n"))
  for (const c of on.copies) expect(c.ended()).toBeNull()
  // A page of another shop, an empty page or an error is a fault at any speed.
  expect(wrong).toEqual([])
  expect(best).not.toBeNull()
}, 1_200_000)

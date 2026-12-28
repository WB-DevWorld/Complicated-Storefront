import { expect, test } from "vitest"
import { decide, faults } from "../../edge/watch.mjs"
import { watched } from "../../deploy/watched.mjs"

const env = { HOME: "https://shop.example/s/gh/en", HEALTH: "https://host.example/healthz", MEDUSA_HEALTH: "https://medusa.example/health" }
const good: Record<string, string> = { "https://shop.example/s/gh/en": "home", "https://host.example/healthz": "{}", "https://medusa.example/health": "OK", "https://shop.example/s/gh/en/products": '<a href="/s/gh/en/products/drill">', "https://shop.example/s/gh/en/products/drill": "a drill" }
/** Answers as told, and counts the pauses between looks. */
function world(broken: (url: string, look: number) => Response | undefined | "away") {
  let pauses = 0
  const get = async (url: string) => { const b = broken(url, pauses); if (b === "away") throw new Error("connect"); return b ?? new Response(good[url] ?? "", { status: url in good ? 200 : 404 }) }
  return { get: get as typeof fetch, pause: async () => { pauses++ }, looks: () => pauses + 1 }
}
const names = (found: { what: string }[]) => found.map((f) => f.what)

test("a shop that answers is read once and gives no alarm", async () => {
  const w = world(() => undefined)
  expect(await faults(env, w)).toEqual([]); expect(w.looks()).toBe(1)
})
test("a restart between two looks is no alarm", async () => {
  expect(await faults(env, world((_, n) => (n < 2 ? "away" : undefined)))).toEqual([])
  // Two different things that each failed once are no alarm either.
  expect(await faults(env, world((u, n) => (u === (n === 0 ? env.HOME : env.HEALTH) ? "away" : undefined)))).toEqual([])
})
test("each thing that stays away is named", async () => {
  expect(names(await faults(env, world(() => "away")))).toEqual(["The shop's server", "The shop's front page", "The product list", "Medusa, the shop system"])
  expect(await faults(env, world((u) => (u.endsWith("/drill") ? new Response("", { status: 503 }) : undefined)))).toEqual([{ what: "A product page", why: "status 503" }])
  expect(await faults(env, world((u) => (u.endsWith("/products") ? new Response("nothing here") : undefined)))).toEqual([{ what: "The product list", why: "it shows no product" }])
  expect(names(await faults(env, world((u) => (u === env.MEDUSA_HEALTH ? "away" : undefined))))).toEqual(["Medusa, the shop system"])
  expect(await faults({ ...env, MEDUSA_HEALTH: undefined }, world((u) => (u === env.MEDUSA_HEALTH ? "away" : undefined)))).toEqual([])
})

test("a shop that answers and says that something keeps failing in it rings too", async () => {
  const says = (checks: object) => world((u) => (u === "https://host.example/health/alerts" ? Response.json({ status: "attention", checks }) : undefined))
  expect(await faults(env, says({ serverErrors: "attention", ordersNotMade: "ok", signInFailures: "ok", newer: "attention" }))).toEqual([{ what: "Pages or forms that fail", why: "several times in ten minutes" }])
  expect(await faults(env, says({ serverErrors: "ok" }))).toEqual([])
  expect(await faults(env, world((u) => (u.endsWith("/health/alerts") ? new Response("<html>") : undefined)))).toEqual([])
  const found = await faults(env, says({ ordersNotMade: "attention" })), at = Date.UTC(2028, 0, 28, 3)
  const r = decide(decide({}, [], at, "Shop").next, found, at, "Shop")
  expect(r.messages).toEqual([{ title: "Shop: something keeps failing", message: "Orders that aren't made: several times in ten minutes\nSince 03:00 UTC.", priority: 5, click: true }])
  expect(decide(r.next, [], at + 600_000, "Shop").messages.map((m) => m.title)).toEqual(["Shop: works again"])
  expect(decide(r.next, [...found, { what: "The shop's server", why: "no answer" }], at + 60_000, "Shop").messages.map((m) => m.title)).toEqual(["Shop: not answering"])
})
test("one of two copies that says it is enough, whichever answers first", async () => {
  for (const first of [0, 1]) {
    let asked = first
    const w = world((u) => (u.endsWith("/health/alerts") ? Response.json({ checks: { ordersNotMade: asked++ % 2 ? "attention" : "ok" } }) : undefined))
    // An odd number of answers in between, as when another program reads the page too.
    const pause = async () => { asked++; await w.pause() }
    expect(names(await faults(env, { ...w, pause }))).toEqual(["Orders that aren't made"])
  }
})
test("each run of the workflow sends its test message once", () => {
  const at = Date.UTC(2028, 0, 28, 9), first = decide({}, [], at, "Shop", "run 1")
  expect(decide(first.next, [], at, "Shop", "run 1").messages).toEqual([])
  expect(decide(first.next, [], at, "Shop", "run 2").messages.map((m) => m.title)).toEqual(["Shop: the alarm is on"])
})

test("one message when it stops, reminders after 15 minutes and then each hour, one when it is back", () => {
  const start = Date.UTC(2026, 11, 28, 9, 0), min = 60_000, away = [{ what: "The shop's front page", why: "status 503" }]
  let was: object = {}
  const at = (m: number, found: { what: string; why: string }[]) => { const r = decide(was, found, start + m * min, "Shop"); was = r.next; return r.messages.map((x) => `${x.priority} ${x.title}`) }
  expect(at(0, [])).toEqual(["3 Shop: the alarm is on"])
  const said: number[] = []
  for (let m = 1; m <= 200; m++) if (at(m, away).length) said.push(m)
  expect(said).toEqual([1, 16, 76, 136, 196])
  expect(at(201, [...away, { what: "Medusa, the shop system", why: "no answer" }])).toEqual(["5 Shop: not answering"])
  expect(at(202, away)).toEqual([])
  const back = decide(was, [], start + 211 * min, "Shop")
  expect(back.messages).toEqual([{ title: "Shop: answers again", message: "It was away for about 210 minutes, since 09:01 UTC.", priority: 4 }])
  was = back.next; expect(at(212, [])).toEqual([])
})
test("a quiet daily sign says that the alarm itself works", () => {
  let was = decide({}, [], Date.UTC(2026, 11, 28, 9), "Shop").next
  expect(decide(was, [], Date.UTC(2026, 11, 28, 23), "Shop").messages).toEqual([])
  expect(decide(was, [], Date.UTC(2026, 11, 29, 6, 59), "Shop").messages).toEqual([])
  const r = decide(was, [], Date.UTC(2026, 11, 29, 7), "Shop"); was = r.next
  expect(r.messages.map((m) => m.title)).toEqual(["Shop: all is well"]); expect(decide(was, [], Date.UTC(2026, 11, 29, 7, 1), "Shop").messages).toEqual([])
})
test("the alarm reads each shop at its public address", () => {
  expect(watched("staging")).toEqual(["CETECH staging", "https://staging-intl.cetechbpa.com/intl/gh/en", "https://staging-intl.cetechbpa.com/healthz"])
  expect(watched("production")).toEqual(["CETECH", "https://cetechbpa.com/intl/gh/en", "https://intl.cetechbpa.com/healthz"])
})

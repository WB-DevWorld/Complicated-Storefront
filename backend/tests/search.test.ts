import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { z } from "zod"
import { Database, Events } from "../src/platform/index.js"
import { Registry } from "../src/registry/index.js"
import * as words from "../src/search/words.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database
beforeAll(async () => { on = await startBackend(); db = on.app.get(Database) })
afterAll(() => on.stop())
const call = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/search/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const good = (item: string, title: string, more: object = {}) => ({ item, handle: `${item}-page`, title, codes: [], more: [], price: 10, from: false, inStock: true, ...more })
const GHANA = [{ country: "gh", currency: "ghs" }]
/** Reads a store the way a shop's server does. Its last reading is made old first. */
async function read(store: string, goods: object[], sold = GHANA, currency = "ghs") {
  await db.pool.query("update search.stores set read_at = now() - interval '1 day' where store = $1", [store])
  const { turns } = (await (await call("turn", { stores: [store] })).json()) as { turns: { store: string; turn: string }[] }
  expect(turns).toHaveLength(1)
  const { turn } = turns[0]!
  if (goods.length) expect((await call("goods", { store, turn, currency, goods })).status).toBe(204)
  expect((await call("done", { store, turn, sold })).status).toBe(204)
}
type Line = { store: string; title: string; price: number | null; offers: number; item: string; currency: string; seller: unknown; was: number | null }
type Answer = { goods: Line[]; count: number; more: boolean; partly: boolean; stores: { store: string; count: number }[]; read?: string }
const search = async (stores: string[], q: string | undefined, more: object = {}) => (await (await call("search", { stores, country: "gh", currency: "ghs", ...(q === undefined ? {} : { q }), limit: 24, offset: 0, ...more })).json()) as Answer
const titles = async (...of: Parameters<typeof search>) => (await search(...of)).goods.map((g) => g.title)

it("forgives and splits words exactly as the shop's own search does", async () => {
  const shop = (await import(new URL("../../src/lib/find.ts", import.meta.url).href)) as { split: (s: string) => string[]; code: (s: string) => string; near: typeof words.near; find: (list: object[], q: string) => { list: { title: string }[] }; wordsOf: (t: object) => object }
  for (const s of ["Câble 20L, 3-core", "LEY-20", "Boxes of glasses", "«Été» 2½"]) { expect(words.split(s)).toEqual(shop.split(s)); expect(words.code(s)).toBe(shop.code(s)) }
  for (const [a, b] of [["hamer", "hammer"], ["hammer", "hamemr"], ["saw", "paint"]] as const) for (const most of [1, 2]) expect(words.near(a, b, most)).toBe(shop.near(a, b, most))
  // The same goods and the same searches, there and here.
  const goods = ["Claw Hammer 500 g", "Boxes of Nails", "Garden Tap", "Masking Tape", "Batteries AA", "Cable 20L Reel"]
  await read("same", goods.map((t, i) => good(`same-${i}`, t, { codes: [`LEY-2${i}`] })))
  const index = goods.map((title, i) => ({ title, words: shop.wordsOf({ name: [title], more: [], codes: [`LEY-2${i}`] }) }))
  for (const q of ["hammers", "hamer", "box", "tap", "battery", "20l reel", "ley20", "ley 21", "price of nails", "tape masking"]) expect([q, new Set(await titles(["same"], q))]).toEqual([q, new Set(shop.find(index, q).list.map((x) => x.title))])
})

it("answers only the dashboard, and never repeats what doesn't fit", async () => {
  expect((await call("turn", { stores: [] }, "wrong")).status).toBe(401)
  const wrong = await call("goods", { store: "x", turn: randomUUID(), currency: "ghs", goods: [{ ...good("a", "Saw"), cost: 7, note: "ama@example.test" }] })
  expect(wrong.status).toBe(400); expect(await wrong.text()).not.toContain("ama@")
})

it("finds over the stores it is asked for, and never names another one", async () => {
  await read("north", [good("n1", "Red Paint 5L", { brand: "Tint" }), good("n2", "Paint Brush")]); await read("south", [good("s1", "Blue Paint")]); await read("hidden", [good("h1", "Secret Paint")])
  const all = await search(["north", "south"], "paint")
  expect(all.goods.map((g) => g.item).sort()).toEqual(["n1", "n2", "s1"]); expect(all.count).toBe(3)
  expect(all.stores).toEqual([{ store: "north", count: 2 }, { store: "south", count: 1 }])
  expect(await titles(["north", "south"], "paint", { store: "hidden" })).toEqual([])
  expect(await titles(["north", "south"], "paint", { store: "south" })).toEqual(["Blue Paint"])
  expect(await titles(["north"], "tint")).toEqual(["Red Paint 5L"])
})

it("sells only where the store sells, and in the currency of that country", async () => {
  await read("abroad", [good("a1", "Kettle", { price: 9.5 })], [{ country: "us", currency: "usd" }], "usd")
  expect(await titles(["abroad"], "kettle")).toEqual([])
  expect((await search(["abroad"], "kettle", { country: "us" })).goods).toMatchObject([{ currency: "usd", price: 950 }])
  // Asked in cedis, a price in dollars passes no filter and comes after those in cedis.
  await read("mixed", [good("m1", "Kettle Blue", { price: 80 })], [{ country: "us", currency: "ghs" }])
  expect(await titles(["abroad", "mixed"], "kettle", { country: "us", max: 100 })).toEqual(["Kettle Blue"])
  expect(await titles(["abroad", "mixed"], "kettle", { country: "us", sort: "price-asc" })).toEqual(["Kettle Blue", "Kettle"])
})

it("shows the same thing in several stores once, and side by side when asked", async () => {
  await read("one", [good("same-item", "Ladder", { price: 300 })]); await read("two", [good("same-item", "Ladder", { price: 250, was: 280, seller: "Two Ltd" })]); await read("three", [good("same-item", "Ladder", { price: 100, inStock: false })])
  const stores = ["one", "two", "three"], found = await search(stores, "ladder")
  // The cheapest that can be bought now, not the sold-out one.
  expect(found.goods).toMatchObject([{ store: "two", price: 25000, was: 28000, offers: 3, seller: "Two Ltd" }]); expect(found.count).toBe(1)
  const compare = async (stores: string[], store = "one") => ((await (await call("compare", { stores, country: "gh", currency: "ghs", store, handle: "same-item-page" })).json()) as { offers: Line[] }).offers.map((o) => o.store)
  expect(await compare(stores)).toEqual(["two", "one", "three"]); expect(await compare(["one", "three"])).toEqual(["one", "three"])
  // A store that the page may not name gives nothing away.
  expect(await compare(["one", "three"], "two")).toEqual([])
  expect(await titles(stores, undefined, { store: "two" })).toEqual(["Ladder"])
})

it("forgives a slip only when nobody sells anything by the word, and says how it read it", async () => {
  await read("slips", [good("p1", "Grinder"), good("p2", "Wrench Set"), good("p3", "Wrench", { inStock: false })])
  expect(await search(["slips"], "grindr")).toMatchObject({ read: "grinder", goods: [{ title: "Grinder" }] })
  expect((await search(["slips"], "grinder")).read).toBeUndefined()
  // No product has every word: the closest, and it says so.
  expect(await search(["slips"], "grinder qwertyz")).toMatchObject({ partly: true, goods: [{ title: "Grinder" }] })
  expect(await search(["slips"], "qwertyz")).toMatchObject({ count: 0, partly: false })
  // What can't be bought now comes last; other words for the same thing come from the shop.
  expect(await titles(["slips"], "wrench")).toEqual(["Wrench Set", "Wrench"])
  expect(await titles(["slips"], "spanner", { also: ["wrench"] })).toEqual(["Wrench Set", "Wrench"])
  for (const odd of ["'", "a & | !", "':*", "\\", "''''", "<->"]) expect((await call("search", { stores: ["slips"], country: "gh", currency: "ghs", q: odd, limit: 5, offset: 0 })).status).toBe(200)
})

it("names the sellers of a store with several, and hides one that may no longer sell", async () => {
  const registry = on.app.get(Registry), by = "test", work = async () => { const events = on.app.get(Events); while (await events.runOne()); }
  const ask = async (what: string, body: object) => (await call(what, body)).json() as Promise<{ markets: string[]; seller: Record<string, unknown> | null }>
  const host = await registry.makeBusiness({ name: "Host", country: "GH", by }), [market, single] = [await registry.makeStore({ business: host.id, key: "bazaar", name: "Bazaar", kind: "marketplace", by }), await registry.makeStore({ business: host.id, key: "alone", name: "Alone", by })]
  const [esi, kofi] = [await registry.makeBusiness({ name: "Esi Trading", country: "GH", by }), await registry.makeBusiness({ name: "Kofi Tools", country: "GH", by, known: { system: "erpnext", kind: "company", theirs: "Kofi Tools Ltd" } })]
  const place = await registry.makePlace({ store: market.id, business: esi.id, name: "Esi's Shop", handle: "esis-shop", by }); await registry.makePlace({ store: market.id, business: kofi.id, name: "Kofi", handle: "kofi", by })
  const seller = async (by: string, is = "", store = "bazaar") => (await ask("seller", { store, by, is })).seller
  // Not open yet: no word about sellers.
  expect([(await ask("markets", { stores: ["bazaar", "alone"] })).markets, await seller("handle", "esis-shop")]).toEqual([[], null])
  for (const store of [market, single]) await registry.changeStore(store.id, { status: "open", by })
  expect((await ask("markets", { stores: ["bazaar", "alone", "made-up"] })).markets).toEqual(["bazaar"]); expect((await ask("markets", { stores: ["alone"] })).markets).toEqual([])
  expect(await seller("handle", "esis-shop")).toEqual({ place: place.id, name: "Esi's Shop", handle: "esis-shop", since: place.joinedAt.toISOString(), own: false, companies: [] })
  expect([(await seller("place", place.id))!.handle, (await seller("company", "Kofi Tools Ltd"))!.companies, (await seller("own"))!.own]).toEqual(["esis-shop", ["Kofi Tools Ltd"], true])
  // Nobody guesses: an unknown company, a place of another store, and a store with one seller.
  expect([await seller("company", "Kofi"), await seller("place", single.own), await seller("own", "", "alone"), await seller("own", "", "made-up")]).toEqual([null, null, null, null])

  const goods = [good("b1", "Bazaar Kettle", { place: place.id }), good("b2", "Bazaar Pan", { seller: "Kofi Tools Ltd" }), good("b3", "Bazaar Cup", { place: single.own, seller: "Odd" })]
  await read("bazaar", goods); await work()
  const names = async () => Object.fromEntries((await search(["bazaar"], "bazaar")).goods.map((g) => [g.title, g.seller]))
  expect(await names()).toEqual({ "Bazaar Kettle": "Esi's Shop", "Bazaar Pan": "Kofi Tools Ltd", "Bazaar Cup": "Odd" })
  await registry.changePlace(place.id, { name: "Esi & Co", by }); await work(); expect(await names()).toMatchObject({ "Bazaar Kettle": "Esi & Co" })
  await registry.changePlace(place.id, { status: "suspended", by }); await work()
  expect([Object.keys(await names()).sort(), await seller("handle", "esis-shop")]).toEqual([["Bazaar Cup", "Bazaar Pan"], null])
  // Medusa may still show it for a moment. It doesn't come back by that.
  await read("bazaar", goods); expect(await names()).not.toHaveProperty("Bazaar Kettle")
  await registry.changePlace(place.id, { status: "active", by }); await read("bazaar", goods); expect(await names()).toMatchObject({ "Bazaar Kettle": "Esi & Co" })
})

it("never reads a slip as a word that only another store has", async () => {
  await read("own-words", [good("w1", "Trowel")]); await read("other-words", [good("w2", "Zeppelin")]); await read("far-words", [good("w3", "Quadrant")], [{ country: "us", currency: "ghs" }])
  expect(await search(["other-words"], "zepelin")).toMatchObject({ read: "zeppelin", count: 1 })
  for (const q of ["zepelin", "zeppelin", "zepelin trowel", "quadrnt"]) { const found = await search(["own-words", "far-words"], q); expect(found.read, q).toBeUndefined(); expect(JSON.stringify(found), q).not.toMatch(/zeppelin|quadrant/i) }
  // Another store's word doesn't stop this store's own from being meant.
  await read("other-words", [good("w2", "Trowal")]); expect(await search(["own-words"], "trowal")).toMatchObject({ read: "trowel", count: 1 })
})

it("counts anew after many goods came in, so that Postgres plans well at once", async () => {
  const known = async () => (await db.pool.query("select reltuples::int n from pg_class where oid = 'search.goods'::regclass")).rows[0].n as number
  await db.pool.query("update search.stores set read_at = null where store = 'crowd'")
  const { turns: [t] } = (await (await call("turn", { stores: ["crowd"] })).json()) as { turns: { turn: string }[] }
  for (let i = 0; i < 8; i++) await call("goods", { store: "crowd", turn: t!.turn, currency: "ghs", goods: Array.from({ length: 200 }, (_, j) => good(`c${i}-${j}`, `Crowd ${j}`)) })
  await call("done", { store: "crowd", turn: t!.turn, sold: GHANA })
  // What was written is reported to Postgres's own counters a moment later.
  for (let i = 0; i < 50 && (await known()) < 1600; i++) { await read("crowd-after", [good("ca", "After")]); await new Promise((r) => setTimeout(r, 100)) }
  expect(await known()).toBeGreaterThanOrEqual(1600)
})

it("lets one server read a store at a time, and loses nothing when a reading stops half way", async () => {
  await read("turns", [good("t1", "Lamp"), good("t2", "Lamp Shade")])
  const turn = async () => ((await (await call("turn", { stores: ["turns"] })).json()) as { turns: { turn: string }[] }).turns
  expect(await turn()).toEqual([])
  await db.pool.query("update search.stores set read_at = now() - interval '1 day' where store = 'turns'")
  const all = (await Promise.all([turn(), turn(), turn()])).flat()
  expect(all).toHaveLength(1)
  await call("goods", { store: "turns", turn: all[0]!.turn, currency: "ghs", goods: [good("t1", "Lamp Red")] })
  expect(new Set(await titles(["turns"], "lamp"))).toEqual(new Set(["Lamp Red", "Lamp Shade"]))
  // It took too long, so another server reads the store, and the first one is told.
  await db.pool.query("update search.stores set turn_at = now() - interval '1 hour' where store = 'turns'")
  const [next] = await turn()
  expect((await call("done", { store: "turns", turn: all[0]!.turn, sold: GHANA })).status).toBe(409)
  await call("goods", { store: "turns", turn: next!.turn, currency: "ghs", goods: [good("t1", "Lamp Red")] })
  expect((await call("done", { store: "turns", turn: next!.turn, sold: GHANA })).status).toBe(204)
  expect(await titles(["turns"], "lamp")).toEqual(["Lamp Red"])
  expect((await db.pool.query("select count(*)::int n from search.met")).rows[0].n).toBe(0)
})

it("writes a product again only when something of it changed", async () => {
  const xmin = async () => (await db.pool.query("select item, xmin::text from search.goods where store = 'quiet' order by item")).rows
  await read("quiet", [good("q1", "Fan"), good("q2", "Iron")]); const before = await xmin()
  await read("quiet", [good("q1", "Fan"), good("q2", "Iron", { price: 11 })]); const after = await xmin()
  expect(after[0]).toEqual(before[0]); expect(after[1]).not.toEqual(before[1])
})

it("reads the same shapes that the shop writes", async () => {
  const own = (await import("../src/search/shapes.js")) as Record<string, unknown>, shop = (await import(new URL("../../src/settings/all-stores.ts", import.meta.url).href)) as typeof own
  for (const name of ["turnShape", "goodsShape", "doneShape", "searchShape", "compareShape", "marketsShape", "sellerShape"]) expect(z.toJSONSchema(shop[name] as z.ZodType, { io: "input" }), name).toEqual(z.toJSONSchema(own[name] as z.ZodType, { io: "input" }))
  // And the shop understands what comes back.
  const { foundShape, offersShape } = shop as Record<string, z.ZodType>
  await read("shapes", [good("s1", "Shape sander", { seller: "A", picture: "https://pictures.test/s.png" })])
  expect(foundShape!.safeParse(await search(["shapes"], "sander")).error).toBeUndefined()
  // A seller's picture, which only a shop can open, and nothing else that isn't a web address.
  const kept = `own:///${"a".repeat(64)}/clay-pot.webp`
  await read("kept", [good("k1", "Clay pot", { picture: kept })]); expect((await search(["kept"], "pot")).goods[0]).toMatchObject({ picture: kept })
  for (const bad of ["own:///abc/pot.webp", "data:image/png;base64,AAAA", "javascript:alert(1)", `${kept}?x`]) expect((own.good as z.ZodType).safeParse({ ...good("k2", "Pot"), picture: bad }).success, bad).toBe(false)
  expect(offersShape!.safeParse(await (await call("compare", { stores: ["shapes"], country: "gh", currency: "ghs", store: "shapes", handle: "s1-page" })).json()).error).toBeUndefined()
})

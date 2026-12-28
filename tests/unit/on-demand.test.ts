import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { live, parseStorefronts, type Storefront, storefront } from "@/lib/config"
import { allNeighbours, hasNeighbours } from "@/lib/neighbours"
import { Away, loadEach } from "@/lib/on-demand"
import { merge } from "@/lib/published"
import { resolve } from "@/lib/resolve"
import { sign, unsign } from "@/lib/shared-cache"
import { pretendBoard, pretendStore, told } from "../on-demand-board"

const raw = JSON.parse(readFileSync("config/test.json", "utf8")), file = parseStorefronts(raw)
const [north, south] = raw
const shop = (id: string, more: object = {}) => ({ ...south, id, name: id, hosts: [`${id}.test`], publicOrigin: `https://${id}.test`, publicPath: "", medusa: { ...south.medusa, publishableKeyEnv: `${id.toUpperCase().replaceAll("-", "_")}_MEDUSA_KEY` }, ...more })
const NAMES = { MEDUSA_URL: "http://m", NORTH_KEY: "a", SOUTH_KEY: "b", NORTH_EDGE_KEY: "c", NORTH_CUSTOMER_KEY: "n", OWN_MEDUSA_KEY: "x", ...Object.fromEntries(["A", "B", "C", "D", "THIEF", "WEST"].map((x) => [`${x}_MEDUSA_KEY`, "k"])) }
let time = 1_800_000_000_000
const later = (ms: number) => { time += ms }
/** One question after the other goes out by itself: this waits until nothing moves any more. */
const quiet = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)) }

beforeEach(() => { for (const [k, v] of Object.entries(NAMES)) vi.stubEnv(k, v); vi.spyOn(console, "error").mockImplementation(() => {}) })
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); Object.assign(live, { each: undefined, list: undefined, from: "file", published: undefined, refused: undefined, dashboard: undefined }) })

async function server(board = pretendBoard(), { kept = pretendStore(), previewOrigin, most, pictures = async () => {} }: { kept?: ReturnType<typeof pretendStore>; previewOrigin?: string; most?: number; pictures?: (x: unknown) => Promise<void> } = {}) {
  const s = loadEach({ asks: board.asks, store: kept.store, file, now: () => time, previewOrigin, most, pictures })
  live.each = s.each; await s.start(); await quiet()
  const see = async (host: string, path = "/gh/en") => { const r = resolve(await s.each.at(host, path), host, path); return r.kind === "page" ? r.storefront.name : r.kind === "redirect" ? `to ${r.to}` : "none" }
  const round = async () => { later(15_000); const x = await s.round(); await quiet(); return x }
  return { ...s, board, kept, see, round }
}

describe("both ways say the same", () => {
  const signIn = { issuer: "https://evil.test/realms/x", api: "https://evil.test", website: "https://evil.test", clientId: "x" }
  const cases: Record<string, { before?: object[]; now: object[]; hosts: string[] }> = {
    "a plain shop beside those of the file": { now: [shop("a"), { ...north, name: "New North" }], hosts: ["a.test"] },
    "a broken record after a good one": { before: [shop("a", { name: "Good" }), shop("b")], now: [shop("a", { publicPath: "no slash" }), shop("b", { name: "New" })], hosts: ["a.test", "b.test"] },
    "a broken record from the start": { now: [shop("a", { languages: [] })], hosts: ["a.test"] },
    "an address of the file's shop": { now: [shop("thief", { hosts: north.hosts, publicPath: north.publicPath })], hosts: ["thief.test"] },
    "an address of another shop of the dashboard": { now: [shop("a"), shop("b", { hosts: ["a.test"] })], hosts: ["a.test", "b.test"] },
    "one host with a shop under a path of it": { now: [shop("a", { hosts: ["one.test"] }), shop("b", { hosts: ["one.test"], publicPath: "/b" })], hosts: ["one.test"] },
    "a key made for another shop": { now: [shop("a"), shop("b", { medusa: { ...south.medusa, publishableKeyEnv: "A_MEDUSA_KEY" } })], hosts: ["a.test", "b.test"] },
    "a key of no shop's name, which the first one has": { now: [shop("a", { medusa: { ...south.medusa, publishableKeyEnv: "OWN_MEDUSA_KEY" } }), shop("b", { medusa: { ...south.medusa, publishableKeyEnv: "OWN_MEDUSA_KEY" } })], hosts: ["a.test", "b.test"] },
    "a key of the file's shop": { now: [shop("a", { medusa: { ...south.medusa, publishableKeyEnv: "SOUTH_KEY" } })], hosts: ["a.test"] },
    "a key this server hasn't": { now: [shop("nokey")], hosts: ["nokey.test"] },
    "payment and sign-in without the server's word": { now: [{ ...north, name: "N", signIn, checkoutCountries: ["ng"] }, shop("a", { checkoutCountries: ["gh"], payments: north.payments })], hosts: ["a.test"] },
    "an earlier domain": { now: [shop("a", { formerHosts: ["old.test"] })], hosts: ["a.test", "old.test"] },
    "an earlier domain that another shop has now": { now: [shop("a", { formerHosts: ["old.test", "b.test"] }), shop("b")], hosts: ["a.test", "old.test", "b.test"] },
    "an earlier domain that is another's public one behind a website in front": { now: [shop("a", { formerHosts: ["front.test"] }), shop("b", { publicOrigin: "https://front.test" })], hosts: ["a.test", "front.test"] },
    "an earlier domain of two shops": { now: [shop("a", { formerHosts: ["old.test"] }), shop("b", { formerHosts: ["old.test"] })], hosts: ["old.test"] },
    "a closed shop": { now: [shop("a", { closed: true })], hosts: ["a.test"] },
    "a shop that was taken back": { before: [shop("a"), { ...south, name: "Published" }], now: [], hosts: ["a.test"] },
    "a shop that moved, and another in its old place": { before: [shop("a"), shop("b")], now: [shop("a", { hosts: ["new.test"], publicOrigin: "https://new.test" }), shop("b", { hosts: ["a.test"], publicOrigin: "https://a.test" })], hosts: ["a.test", "b.test", "new.test"] },
  }
  it.each(Object.keys(cases))("%s", async (name) => {
    const { before = [], now, hosts } = cases[name]!, all = [...hosts, south.hosts[0], north.hosts[0]]
    // The way of before: everything at once, twice.
    const old = merge(file, file, { storefronts: told(before as never), drafts: [] }), then = merge(file, old.list, { storefronts: told(now as never), drafts: [] })
    const board = pretendBoard(before as never), s = await server(board)
    for (const h of all) await s.see(h)
    for (const id of [...board.shops.keys()]) if (!now.some((x) => (x as { id: string }).id === id)) board.takeBack(id)
    board.publish(...(now as Parameters<typeof board.publish>)); await s.round()
    for (const h of all) for (const path of ["/gh/en", "/", "/b/gh/en", "/shop/gh/en"]) {
      const mine = resolve(await s.each.at(h, path), h, path), theirs = resolve(then.list, h, path)
      expect(mine, `${h}${path}`).toEqual(theirs)
    }
    await quiet()
    expect(live.refused).toEqual(then.refused); expect([...live.published!].sort()).toEqual([...then.published].sort())
    for (const x of then.list) expect(storefront(x.id)).toEqual(x)
  })
})

describe("a server that loads one shop at a time", () => {
  it("asks for nothing but the shop that somebody opens, and once for many visitors", async () => {
    const s = await server(pretendBoard([shop("a"), shop("b"), shop("c")] as never))
    expect(s.board.asked()).toEqual([])
    expect(await Promise.all(Array.from({ length: 50 }, () => s.see("a.test")))).toEqual(Array(50).fill("a"))
    expect(s.board.asked()).toEqual(["a"]); expect(s.each.held().map((x) => x.id)).toEqual(["north", "south", "a"])
    expect(await s.see("A.TEST")).toBe("a")
  })
  it("takes the shops of its own file before the first visitor", async () => {
    const s = await server(pretendBoard([{ ...south, name: "Published" }, shop("a")] as never))
    expect(s.board.asked()).toEqual(["south"]); expect(await s.see(south.hosts[0])).toBe("Published")
  })
  it("sends nobody to the dashboard for a name that no shop has, however many are made up", async () => {
    const s = await server(pretendBoard([shop("a")] as never))
    for (let i = 0; i < 500; i++) expect(await s.see(`made-up-${i}.test`)).toBe("none")
    expect(s.board.said.shops).toHaveLength(0); expect(s.board.said.changes).toHaveLength(1)
  })
  it("opens a new shop with the next question", async () => {
    const s = await server(); expect(await s.see("a.test")).toBe("none")
    s.board.publish(shop("a") as never); await s.round()
    expect(await s.see("a.test")).toBe("a")
  })
  it("asks again only for what changed", async () => {
    const s = await server(pretendBoard([shop("a"), shop("b")] as never)); await s.see("a.test"); await s.see("b.test"); s.board.said.shops.length = 0
    await s.round(); expect(s.board.asked()).toEqual([])
    s.board.publish(shop("a", { name: "New" }) as never); await s.round()
    expect(s.board.asked()).toEqual(["a"]); expect(await s.see("a.test")).toBe("New")
  })
  it("shows no old record for good when a change comes while the answer is on its way", async () => {
    const board = pretendBoard([shop("a", { name: "Old" })] as never), s = await server(board)
    let go = () => {}; board.said.after = () => new Promise((r) => { go = r })
    const first = s.see("a.test"); await quiet(); board.said.after = async () => {}
    board.publish(shop("a", { name: "New" }) as never); later(1); const asking = s.round(); await quiet()
    go(); await first; await asking; await quiet()
    expect(await s.see("a.test")).toBe("New")
  })
  it("asks again after ten minutes, even when nobody told it of a change", async () => {
    const s = await server(pretendBoard([shop("a", { name: "Old" })] as never)); await s.see("a.test")
    s.board.shops.set("a", shop("a", { name: "Told by nobody" }) as never)
    later(300_000); expect(await s.see("a.test")).toBe("Old"); await quiet(); expect(await s.see("a.test")).toBe("Old")
    later(301_000); await s.see("a.test"); await quiet(); expect(await s.see("a.test")).toBe("Told by nobody")
  })
  it("looks at everything again after the dashboard was started again", async () => {
    const s = await server(pretendBoard([shop("a"), shop("b")] as never)); await s.see("a.test"); s.board.said.shops.length = 0
    s.board.shops.set("a", shop("a", { name: "Made by newer code" }) as never); s.board.shops.delete("b"); s.board.restart(); await s.round()
    expect(s.board.asked()).toEqual(["a"]); expect(await s.see("a.test")).toBe("Made by newer code"); expect(await s.see("b.test")).toBe("none")
  })
  it("keeps the shops used last, and brings back one that made room, also the good record of one that is refused now", async () => {
    const s = await server(pretendBoard([shop("a", { name: "Good" }), shop("b"), shop("c"), shop("d")] as never), { most: 2 })
    await s.see("a.test"); s.board.publish(shop("a", { languages: [] }) as never); await s.round(); expect(await s.see("a.test")).toBe("Good")
    for (const id of ["b", "c", "d"]) { later(61_000); await s.see(`${id}.test`) }
    // The good record that nobody else has makes no room.
    expect(s.each.held().map((x) => x.id)).toEqual(["north", "south", "a", "d"])
    expect(await s.see("b.test")).toBe("b"); expect(await s.see("a.test")).toBe("Good")
    // Another server, or this one after a start, finds it beside itself.
    const next = await server(s.board, { kept: s.kept }); expect(await next.see("a.test")).toBe("Good"); expect(live.refused!.a).toContain("languages")
  })
  it("tries a refused one again when what stood in its way is gone", async () => {
    const s = await server(pretendBoard([shop("a"), shop("b", { hosts: ["a.test", "b.test"] })] as never))
    expect(await s.see("b.test")).toBe("none"); expect(live.refused!.b).toContain("share the same address")
    s.board.publish(shop("a", { hosts: ["other.test"] }) as never); await s.round()
    expect(await s.see("b.test")).toBe("b"); expect(live.refused).toEqual({})
  })
  it("doesn't let a visitor wait for a shop's pictures the first time, and waits for them behind the page later", async () => {
    let there = () => {}; const waits = new Promise<void>((r) => { there = r }), board = pretendBoard([shop("a", { name: "Old" })] as never), s = await server(board, { pictures: () => waits })
    expect(await s.see("a.test")).toBe("Old")
    board.publish(shop("a", { name: "New" }) as never); await s.round(); expect(await s.see("a.test")).toBe("Old")
    there(); await quiet(); expect(await s.see("a.test")).toBe("New")
  })
})

describe("while the dashboard is away", () => {
  it("goes on, says that it doesn't know a shop it never had, and that there is none where there is none", async () => {
    const s = await server(pretendBoard([shop("a"), shop("b")] as never)); await s.see("a.test")
    s.board.said.away = true; later(3_600_000); expect(await s.round()).toBe(false)
    expect(await s.see("a.test")).toBe("a"); await expect(s.see("b.test")).rejects.toThrow(Away); expect(await s.see("none.test")).toBe("none")
    s.board.said.away = false; later(10_000); expect(await s.see("b.test")).toBe("b")
  })
  it("starts again from what it kept: the list, and each shop that was used", async () => {
    const first = await server(pretendBoard([shop("a"), shop("b"), { ...south, name: "Published" }] as never)); await first.see("a.test")
    first.board.said.away = true; const s = await server(first.board, { kept: first.kept })
    expect(live.from).toBe("copy"); expect(await s.see("a.test")).toBe("a"); expect(await s.see(south.hosts[0])).toBe("Published"); await expect(s.see("b.test")).rejects.toThrow(Away)
    s.board.said.away = false; s.board.publish(shop("a", { name: "New" }) as never); await s.round(); expect(live.from).toBe("dashboard"); expect(await s.see("a.test")).toBe("New")
  })
  it("serves its own file when it has nothing else, and takes the dashboard's record later", async () => {
    const board = pretendBoard([{ ...south, name: "Published" }] as never); board.said.away = true; const s = await server(board)
    expect(await s.see(south.hosts[0])).toBe("South Garden"); await expect(s.see("a.test")).rejects.toThrow(Away)
    board.said.away = false; await s.round(); expect(await s.see(south.hosts[0])).toBe("Published")
  })
  it("doesn't let visitors wait for a dashboard that hangs when an older record is there", async () => {
    const first = await server(pretendBoard([shop("a")] as never)); await first.see("a.test")
    const s = await server(first.board, { kept: { ...first.kept, store: { ...first.kept.store, shared: async () => null } } })
    s.board.said.away = "slow"; const start = Date.now(); expect(await s.see("a.test")).toBe("a"); expect(Date.now() - start).toBeLessThan(2500)
    const again = Date.now(); expect(await s.see("a.test")).toBe("a"); expect(Date.now() - again).toBeLessThan(50)
  })
})

describe("the cache that servers share", () => {
  it("saves a second server the question, but never brings back what is older than a change", async () => {
    const one = await server(pretendBoard([shop("a", { name: "Old" }), shop("b")] as never)); await one.see("a.test"); await one.see("b.test"); one.board.said.shops.length = 0
    one.board.publish(shop("a", { name: "New" }) as never)
    const two = await server(one.board, { kept: one.kept })
    expect(await two.see("b.test")).toBe("b"); expect(one.board.asked()).toEqual([])
    expect(await two.see("a.test")).toBe("New"); expect(one.board.asked()).toEqual(["a"])
  })
  it("passes the same rules as an answer of the dashboard", async () => {
    const one = await server(pretendBoard([shop("a")] as never)); await one.see("a.test")
    one.kept.cache.get("a")!.one.record = shop("a", { medusa: { ...south.medusa, publishableKeyEnv: "NORTH_KEY" } })
    const two = await server(one.board, { kept: one.kept }); expect(await two.see("a.test")).toBe("none"); expect(live.refused!.a).toContain("NORTH_KEY")
  })
  it("takes only what a server with the same key put there under the same name", () => {
    const text = sign("key", "a", { x: 1 })
    expect(unsign("key", "a", text)).toEqual({ x: 1 })
    for (const bad of [unsign("other", "a", text), unsign("key", "b", text), unsign("key", "a", text.replace("1", "2")), unsign("key", "a", "nonsense"), unsign("key", "a", ""), unsign("key", "a", null), unsign("key", "a", ".")]) expect(bad).toBeNull()
  })
})

describe("what the dashboard hears", () => {
  it("which records are here and why one isn't, once, and all of it again when it asks", async () => {
    const s = await server(pretendBoard([shop("a"), shop("b", { languages: [] })] as never)); await s.see("a.test"); await s.see("b.test"); await s.round()
    const last = () => s.board.said.changes.at(-1)!
    expect(Object.keys(last().holds!).sort()).toEqual(["a", "b"]); expect(last().refused.b).toContain("languages")
    await s.round(); expect(last().holds).toBeUndefined(); expect(last().refused.b).toContain("languages")
    s.board.said.tell = true; expect(await s.round()).toBe("tell"); s.board.said.tell = false; await s.round(); expect(Object.keys(last().holds!).sort()).toEqual(["a", "b"])
  })
  it("takes a shop that staff look at, and one that is new, without a visitor", async () => {
    const s = await server(pretendBoard([shop("a"), shop("b")] as never)); s.board.said.look.push("a"); await s.round(); expect(s.board.asked()).toEqual(["a"])
    s.board.publish(shop("c", { languages: [] }) as never); await s.round(); expect(live.refused!.c).toContain("languages")
  })
})

describe("drafts", () => {
  const previewOrigin = "https://preview.test"
  it("are asked for at each look, and stand beside the public shop", async () => {
    const board = pretendBoard([shop("a", { name: "Public" })] as never); board.drafts.set("a", shop("a", { name: "Draft" }) as never); const s = await server(board, { previewOrigin })
    expect(await s.see("preview.test", "/a/gh/en")).toBe("Draft"); expect(await s.see("a.test")).toBe("Public")
    board.drafts.set("a", shop("a", { name: "Saved" }) as never); await s.refresh("a"); expect(await s.see("preview.test", "/a/gh/en")).toBe("Saved")
    expect(storefront("a--draft")).toMatchObject({ preview: true, payments: [], publicOrigin: previewOrigin })
    board.drafts.delete("a"); await s.refresh("a"); expect(await s.see("preview.test", "/a/gh/en")).toBe("none")
    board.drafts.set("b", shop("b", { medusa: { ...south.medusa, publishableKeyEnv: "NORTH_KEY" } }) as never); expect(await s.see("preview.test", "/b/gh/en")).toBe("none"); expect(live.refused!["b--draft"]).toContain("NORTH_KEY")
  })
})

it("shops that want to be found are named before anybody opened them", async () => {
  const access = { found: true, showsOthers: true, sharedSignIn: false }, s = await server(pretendBoard([shop("a", { access }), shop("b", { access }), shop("c"), shop("d", { access, excludedCountries: ["gh"] })] as never)); await s.see("a.test")
  const w = { shop: storefront("a") as Storefront, country: "gh", lang: "en" as const }
  expect(hasNeighbours(w)).toBe(true); expect(s.board.asked()).toEqual(["a"])
  expect((await allNeighbours(w)).map((x) => x.id)).toEqual(["b"]); expect(hasNeighbours({ ...w, shop: { ...w.shop, access: { ...w.shop.access!, showsOthers: false } } })).toBe(false)
})

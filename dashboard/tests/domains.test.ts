// Brands' own domains in the built dashboard, with a pretend DNS and a pretend Cloudflare: two brands, kept apart.
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { pretendCloudflare, pretendDns } from "./pretend-domains"
import { ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const TARGET = "customers.platform.net", TOKEN = "test-only-token", ZONE = "0123456789abcdef0123456789abcdef"
const extra: Record<string, string> = { PLATFORM_DOMAIN: "shops.platform.com" }
let board: Awaited<ReturnType<typeof startDashboard>>, dns: Awaited<ReturnType<typeof pretendDns>>, cf: Awaited<ReturnType<typeof pretendCloudflare>>
let owner: Caller, ama: Caller, kofi: Caller, publisher: Caller, editor: Caller, orders: Caller
let north: number, south: number
const live = async () => Object.fromEntries((await published()).body.storefronts.map((s: { id: string }) => [s.id, s]))
const add = async (who: Caller, shop: number, host: string, more: object = {}) => who.call("POST", "/domains", { shop, host, ...more })
const press = (who: Caller, id: number, what: string) => who.call("POST", `/domains/${id}/${what}`)
const next = async (who: Caller, id: number) => (await who.call("GET", `/domains/${id}/next`)).body
/** As if the last look were a while ago. */
const later = (id: number, more = "") => board.sql(`update domains set checked_at = now() - interval '2 hours'${more} where id = ${id}`)
const again = async (id: number, who = owner, more = "") => { later(id, more); const a = await press(who, id, "check"); expect(a.status, JSON.stringify(a.body)).toBe(200); return a.body }
const prove = async (who: Caller, id: number) => { const [txt] = (await next(who, id)).records; dns.txt.set(txt.name, ["something else", txt.value]); return again(id, who) }
const message = (a: { body: unknown }) => JSON.stringify(a.body)

beforeAll(async () => {
  dns = await pretendDns(); cf = await pretendCloudflare(ZONE, TOKEN)
  extra.DNS_SERVERS = dns.address
  board = await startDashboard(extra)
  owner = await board.signIn(board.owner)
  const shops = (await owner.call("GET", "/shops?draft=true&depth=0")).body.docs as { id: number; key: string }[]
  north = shops.find((s) => s.key === "north")!.id; south = shops.find((s) => s.key === "south")!.id
  const staff = async (name: string, shop: number, role: string) => { const person = board.lobby.person(name); expect((await owner.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role }] })).status).toBe(201); return board.signIn(person) }
  ama = await staff("Ama North", north, "owner"); kofi = await staff("Kofi South", south, "owner")
  publisher = await staff("Esi Publisher", north, "publisher"); editor = await staff("Kojo Editor", north, "editor"); orders = await staff("Yaw Orders", north, "orders")
  for (const id of [north, south]) { const a = await owner.call("PATCH", `/shops/${id}`, { selling: { ratesUrl: null }, _status: "published" }); expect(a.status, message(a)).toBe(200) }
})
afterAll(async () => { await board?.stop(); dns?.stop(); cf?.stop() })

let mine: number, theirs: number
describe("adding a domain", () => {
  it("is for the brand's owner, in their own shop", async () => {
    const made = await add(ama, north, " WWW.Brand-A.com ")
    expect(made.status, message(made)).toBe(201); mine = made.body.doc.id
    expect(made.body.doc).toMatchObject({ host: "www.brand-a.com", status: "waiting", main: false })
    for (const who of [publisher, editor, orders]) expect((await add(who, north, "x.brand-a.com")).status).toBe(403)
    expect((await add(ama, south, "x.brand-a.com")).status).toBeGreaterThanOrEqual(400)
    expect((await fetch(`${ORIGIN}/api/domains`)).status).toBe(403)
  })
  it("takes nothing that the app must find out itself, from anybody", async () => {
    const wish = { status: "live", token: "mine", held: "www.wish.com", provenAt: "2026-01-01T00:00:00.000Z", main: true, wasLive: true, cloudflareId: "cf-9", reason: "Fine" }
    for (const who of [ama, owner]) {
      const made = await add(who, north, "www.wish.com", wish), id = made.body.doc.id
      expect(made.status).toBe(201)
      const kept = (await owner.call("GET", `/domains/${id}?depth=0`)).body
      expect(kept).toMatchObject({ status: "waiting", main: false, wasLive: false }); expect(kept.token).not.toBe("mine"); expect(kept.token.length).toBeGreaterThan(30); expect(kept.held ?? kept.provenAt ?? kept.cloudflareId ?? null).toBeNull()
      expect((await who.call("PATCH", `/domains/${id}`, wish)).status).toBe(403)
      await who.call("PATCH", `/domains?where[id][equals]=${id}`, wish)
      expect((await who.call("DELETE", `/domains/${id}`)).status).toBe(403)
      expect((await owner.call("GET", `/domains/${id}?depth=0`)).body).toMatchObject({ status: "waiting", main: false })
      expect((await press(who, id, "main")).status).toBe(409)
      expect((await press(who, id, "remove")).status).toBe(200)
    }
  })
  it("refuses numbers, pages, half names, the platform's own and what is there twice", async () => {
    for (const host of ["10.0.0.1", "https://brand-a.com/x", "brand", "x.shops.platform.com", "company.localhost", "www.brand-a.com"]) expect((await add(ama, north, host)).status, host).toBe(400)
  })
  it("shows it to the shop's staff who may look, and to nobody of another brand", async () => {
    for (const who of [ama, publisher, editor, owner]) expect((await next(who, mine)).records[0]).toEqual(expect.objectContaining({ type: "TXT", name: "_shop-verify.www.brand-a.com" }))
    for (const who of [kofi, orders]) {
      for (const [method, path] of [["GET", ""], ["GET", "/next"], ["POST", "/check"], ["POST", "/main"], ["POST", "/back"], ["POST", "/remove"], ["POST", "/live"]] as const) expect((await who.call(method, `/domains/${mine}${path}`)).status, path).toBeGreaterThanOrEqual(403)
    }
    expect((await kofi.call("GET", "/domains")).body.docs).toEqual([]); expect((await kofi.call("GET", "/domains?where[host][contains]=brand")).body.docs).toEqual([])
    expect((await orders.call("GET", "/domains")).status).toBe(403)
    for (const who of [publisher, editor]) for (const what of ["check", "main", "back", "remove", "live"]) expect((await press(who, mine, what)).status, what).toBe(403)
    expect((await press(ama, mine, "live")).status).toBe(403)
    for (const what of ["check", "remove"]) expect((await fetch(`${ORIGIN}/api/domains/${mine}/${what}`, { method: "POST" })).status).toBeGreaterThanOrEqual(401)
    expect((await ama.call("POST", `/domains/${mine}/remove`, undefined, { origin: "https://evil.localhost" })).status).toBeGreaterThanOrEqual(401)
  })
})

describe("the proof", () => {
  it("of one shop never counts for another, and the first to prove a name gets it", async () => {
    const made = await add(kofi, south, "www.brand-a.com"); theirs = made.body.doc.id
    expect(made.status).toBe(201) // nobody holds a name by only adding it
    const mineTxt = (await next(ama, mine)).records[0], theirTxt = (await next(kofi, theirs)).records[0]
    expect(mineTxt.value).not.toBe(theirTxt.value)
    dns.txt.set(mineTxt.name, [mineTxt.value])
    expect((await again(theirs, kofi)).status).toBe("waiting")
    const proven = await again(mine, ama)
    expect(proven).toMatchObject({ status: "proven", reason: "The platform's own domain service is not switched on yet" })
    // Both records stand there now: still only one shop gets the name.
    dns.txt.set(mineTxt.name, [mineTxt.value, theirTxt.value])
    expect(await again(theirs, kofi)).toMatchObject({ status: "waiting", reason: expect.stringContaining("Another shop") })
    expect((await press(kofi, theirs, "remove")).status).toBe(200)
    expect(message(await add(kofi, south, "www.brand-a.com"))).toContain("Another shop here uses this domain")
  })
  it("can't be asked for again and again", async () => {
    await again(mine, ama)
    expect((await press(ama, mine, "check")).status).toBe(429)
  })
})

describe("the shop's address", () => {
  it("changes only when a domain works, which the platform owner says while the service is off", async () => {
    const before = await live()
    expect((await press(ama, mine, "main")).status).toBe(409)
    expect((await press(owner, mine, "live")).body.status).toBe("live")
    expect((await live()).north).toEqual({ ...before.north, formerHosts: ["www.brand-a.com"] })
    const chosen = await press(ama, mine, "main")
    expect(chosen.status, message(chosen)).toBe(200); expect(chosen.body.main).toBe(true)
    const now = await live(), { edgeKeyEnv: _, ...rest } = before.north
    expect(now.north).toEqual({ ...rest, publicOrigin: "https://www.brand-a.com", hosts: ["www.brand-a.com"], formerHosts: ["north-host.localhost:3100"] })
    expect(now.south).toEqual(before.south)
    expect(parseStorefronts([now.north, now.south])[0]!.formerHosts).toEqual(["north-host.localhost:3100"])
  })
  it("still can't be written by the brand's owner, and lets nothing else through", async () => {
    const before = (await live()).north
    await ama.call("PATCH", `/shops/${north}`, { address: { publicOrigin: "https://evil.com", ours: true, hosts: [{ host: "evil.com" }] }, selling: { checkoutCountries: ["ng"] }, _status: "published" })
    expect((await live()).north).toEqual(before)
    await owner.call("PATCH", `/shops/${north}?draft=true`, { selling: { checkoutCountries: ["gh", "us", "ng"] }, _status: "draft" })
    // The owner's unfinished change neither goes out with the button, nor stops it.
    expect((await press(ama, mine, "back")).status).toBe(200); expect((await live()).north).toMatchObject({ publicOrigin: "http://company.localhost:4000", edgeKeyEnv: "NORTH_EDGE_KEY", checkoutCountries: ["gh", "us"] })
    expect((await press(ama, mine, "main")).status).toBe(200); expect((await live()).north).toEqual(before)
    expect((await ama.call("PATCH", `/shops/${north}`, { _status: "published" })).status).toBe(403)
    await owner.call("PATCH", `/shops/${north}`, { selling: { checkoutCountries: ["gh", "us"] }, _status: "published" })
    // Publishing something else goes on as always.
    expect((await publisher.call("PATCH", `/shops/${north}`, { look: { tagline: "Hello" }, _status: "published" })).status).toBe(200)
    expect((await live()).north.publicOrigin).toBe("https://www.brand-a.com")
  })
  it("behind an own domain stays that shop's", async () => {
    const tried = await owner.call("PATCH", `/shops/${south}`, { address: { publicPath: "/shop", hosts: [{ host: "north-host.localhost:3100" }] }, _status: "published" })
    expect(tried.status).toBe(400); expect(message(tried)).toContain("The earlier address north-host.localhost:3100 of north belongs to another storefront")
    await owner.call("PATCH", `/shops/${south}`, { address: { publicPath: null, hosts: [{ host: "south.localhost:3100" }] }, _status: "published" })
  })
})

describe("an address the platform owner types", () => {
  const at = (host: string, more: object = {}) => ({ address: { publicOrigin: `https://${host}`, hosts: [{ host }], ...more }, _status: "published" })
  const put = (host: string, more?: object) => owner.call("PATCH", `/shops/${south}`, at(host, more))
  it("must be ours, proven, or ticked, and the tick counts once", async () => {
    const before = await live(), tried = await put("www.google.com")
    expect(tried.status).toBe(400); expect(message(tried)).toContain("Nobody has shown that www.google.com is ours"); expect(await live()).toEqual(before)
    expect((await put("south.shops.platform.com")).status).toBe(200)
    expect((await live()).south).toMatchObject({ publicOrigin: "https://south.shops.platform.com", formerHosts: ["south.localhost:3100"] })
    const ticked = await put("ticked.com", { ours: true })
    expect(ticked.status, message(ticked)).toBe(200); expect(ticked.body.doc.address.ours).toBe(false)
    expect((await put("other.com")).status).toBe(400)
    expect((await live()).south.formerHosts.sort()).toEqual(["south.localhost:3100", "south.shops.platform.com"])
    // Back to where customers have seen it before, without a tick.
    expect((await put("south.localhost:3100")).status).toBe(200); expect((await put("ticked.com")).status).toBe(200)
  })
  it("is refused when another shop has proven it, tick or not, and can't be brought by another brand", async () => {
    const tried = await put("www.brand-a.com", { ours: true })
    expect(tried.status).toBe(400); expect(message(tried)).toContain("Another shop has proven")
    expect(message(await add(ama, north, "ticked.com"))).toContain("Another shop here uses this domain")
  })
  it("comes by itself to a new shop, also to a copy, and is its own", async () => {
    const made = await owner.call("POST", "/shops?draft=true", { name: "Blue Door", key: "blue-door", _status: "draft" })
    expect(made.status, message(made)).toBe(201)
    expect(made.body.doc.address).toMatchObject({ publicOrigin: "https://blue-door.shops.platform.com", hosts: [{ host: "blue-door.shops.platform.com" }] })
    const renamed = await owner.call("PATCH", `/shops/${made.body.doc.id}?draft=true`, { key: "red-door", _status: "draft" })
    expect(renamed.body.doc.address.publicOrigin).toBe("https://red-door.shops.platform.com")
    const copy = await owner.call("POST", `/shops/${north}/duplicate`, { _status: "draft" }), saved = (await owner.call("GET", `/shops/${copy.body.doc.id}?draft=true&depth=0`)).body
    expect(saved.address).toMatchObject({ publicOrigin: "https://north-2.shops.platform.com", hosts: [{ host: "north-2.shops.platform.com" }] }); expect(saved.address.former ?? []).toEqual([])
  })
})

describe("with Cloudflare", () => {
  let shop: number
  beforeAll(async () => { Object.assign(extra, { CLOUDFLARE_ZONE_ID: ZONE, CLOUDFLARE_API_TOKEN: TOKEN, CLOUDFLARE_API: cf.address, PLATFORM_TARGET: TARGET }); await board.nextDay() })
  it("asks for a certificate only after the proof, and is live when both of Cloudflare's states are", async () => {
    shop = (await add(kofi, south, "shop.brand-b.com")).body.doc.id
    expect((await again(shop, kofi)).status).toBe("waiting"); expect(cf.calls).toEqual([])
    expect(await prove(kofi, shop)).toMatchObject({ status: "certificate", reason: expect.stringContaining(TARGET), records: [{ type: "TXT" }, { type: "CNAME", name: "shop.brand-b.com", value: TARGET }] })
    expect(cf.of("shop.brand-b.com")).toMatchObject({ ssl: { method: "http" } })
    dns.cname.set("shop.brand-b.com", TARGET); cf.of("shop.brand-b.com")!.ssl.status = "pending_validation"
    expect((await again(shop, kofi, ", asked_at = now() - interval '2 hours'")).reason).toContain("points here"); expect(cf.calls.some((c) => c.startsWith("PATCH"))).toBe(true)
    cf.of("shop.brand-b.com")!.status = "active"; expect((await again(shop, kofi)).status).toBe("certificate")
    cf.work("shop.brand-b.com"); expect((await again(shop, kofi)).status).toBe("live")
    expect((await press(kofi, shop, "main")).status).toBe(200); expect((await live()).south.publicOrigin).toBe("https://shop.brand-b.com")
    expect((await press(owner, shop, "live")).status).toBe(409)
  })
  it("keeps a live domain while DNS or Cloudflare doesn't answer, or a certificate is renewed", async () => {
    dns.special.set("_shop-verify.shop.brand-b.com", "broken"); cf.state.broken = true
    expect(await again(shop)).toMatchObject({ status: "live", missingSince: null })
    cf.state.broken = false; dns.special.clear(); cf.of("shop.brand-b.com")!.ssl.status = "pending_validation"
    expect((await again(shop)).status).toBe("live"); cf.work("shop.brand-b.com")
  })
  it("warns when the proof is gone, and gives everything back after seven days", async () => {
    const door = async (on: boolean) => expect((await owner.call("PATCH", `/shops/${south}`, { connection: { signIn: { door: on } }, _status: "published" })).status).toBe(200)
    await door(true); expect((await live()).south.signIn).toEqual({ door: true })
    const txt = dns.txt.get("_shop-verify.shop.brand-b.com")!; dns.txt.delete("_shop-verify.shop.brand-b.com")
    expect(await again(shop)).toMatchObject({ status: "live", reason: expect.stringContaining("Put it back before") })
    expect(await (await kofi.go("/admin")).text()).toContain("Put it back before")
    // The shop is still there, but nobody signs in at an address that may have somebody else behind it.
    expect((await live()).south).toMatchObject({ publicOrigin: "https://shop.brand-b.com", signIn: { door: true, stopped: true } })
    dns.txt.set("_shop-verify.shop.brand-b.com", txt); expect(await again(shop)).toMatchObject({ status: "live", missingSince: null, reason: null })
    expect((await live()).south.signIn).toEqual({ door: true }); await door(false)
    dns.txt.delete("_shop-verify.shop.brand-b.com"); await again(shop)
    expect(await again(shop, owner, ", missing_since = now() - interval '8 days'")).toMatchObject({ status: "failed", main: false })
    expect(cf.of("shop.brand-b.com")).toBeUndefined(); expect((await live()).south.publicOrigin).toBe("https://ticked.com")
    // Free for whoever proves it now, and for the same shop once the record is back.
    dns.txt.set("_shop-verify.shop.brand-b.com", txt); expect((await again(shop)).status).toBe("certificate"); cf.work("shop.brand-b.com"); expect((await again(shop)).status).toBe("live")
  })
  it("goes back to the earlier address when the domain points elsewhere", async () => {
    await press(kofi, shop, "main"); cf.of("shop.brand-b.com")!.status = "moved"
    expect((await again(shop)).status).toBe("certificate"); expect((await live()).south).toMatchObject({ publicOrigin: "https://ticked.com", formerHosts: expect.arrayContaining(["shop.brand-b.com"]) })
    cf.work("shop.brand-b.com"); expect((await again(shop)).status).toBe("live"); expect((await live()).south.publicOrigin).toBe("https://shop.brand-b.com")
  })
  it("takes over a name that Cloudflare already has, and one that vanished there", async () => {
    cf.made.set("cf-old", { id: "cf-old", hostname: "www.brand-c.com", status: "active", ssl: { status: "active", method: "http" } })
    const id = (await add(kofi, south, "www.brand-c.com")).body.doc.id
    expect((await prove(kofi, id)).status).toBe("certificate"); expect(board.sql(`select cloudflare_id from domains where id = ${id}`)).toEqual(["cf-old"])
    cf.made.delete("cf-old"); await again(id); await again(id); expect(cf.of("www.brand-c.com")).toBeDefined()
    // Removed while Cloudflare is away: out of use at once, and cleaned up by the round.
    cf.state.broken = true; expect((await press(kofi, id, "remove")).body.status).toBe("removed"); cf.state.broken = false
    expect(cf.of("www.brand-c.com")).toBeDefined()
    expect((await press(kofi, id, "check")).status).toBe(409)
  })
  it("goes round by itself, where one that fails doesn't stop the others", async () => {
    const [bad, good] = [(await add(kofi, south, "bad.brand-d.com")).body.doc.id, (await add(kofi, south, "good.brand-d.com")).body.doc.id]
    dns.special.set("_shop-verify.bad.brand-d.com", "silent"); dns.txt.set("_shop-verify.good.brand-d.com", [(await next(kofi, good)).records[0].value])
    extra.DOMAIN_SECONDS = "1"; await board.nextDay()
    for (let i = 0; i < 100 && !cf.of("good.brand-d.com"); i++) await new Promise((r) => setTimeout(r, 200))
    cf.work("good.brand-d.com")
    for (let i = 0; i < 100 && (await next(kofi, good)).status !== "live"; i++) await new Promise((r) => setTimeout(r, 200))
    expect((await next(kofi, good)).status).toBe("live"); expect((await next(kofi, bad)).status).toBe("waiting")
    for (let i = 0; i < 100 && cf.of("www.brand-c.com"); i++) await new Promise((r) => setTimeout(r, 200))
    expect(cf.of("www.brand-c.com")).toBeUndefined()
  })
  it("removes the main domain: the shop is back at its earlier address, and another brand may prove the name", async () => {
    expect((await press(ama, mine, "remove")).status).toBe(200)
    expect((await live()).north).toMatchObject({ publicOrigin: "http://company.localhost:4000", hosts: ["north-host.localhost:3100"], edgeKeyEnv: "NORTH_EDGE_KEY" })
    const id = (await add(kofi, south, "www.brand-a.com")).body.doc.id
    expect((await prove(kofi, id)).status).toBe("certificate")
  })
  it("never writes the token of Cloudflare anywhere", async () => expect(board.sql("select count(*) from domains d where d::text like '%test-only-token%'")).toEqual(["0"]))
  it("shows what to do on the domain's page", async () => {
    const page = await kofi.go(`/admin/collections/domains/${shop}`); expect(page.status).toBe(200); expect(await page.text()).toContain("shop.brand-b.com")
  })
})
it("the file's shops publish as before", () => expect(parseStorefronts(JSON.parse(readFileSync("../config/test.json", "utf8")))).toHaveLength(2))

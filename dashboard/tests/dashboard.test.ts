// The built dashboard, end to end: who may do what, what reaches the shop, and one brand kept apart from another.
import { createHash, randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import sharp from "sharp"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { merge } from "@/lib/published"
import { KEY, ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>
let owner: Caller, editor: Caller, publisher: Caller, stranger: Caller
let north: number, south: number
const file = parseStorefronts(JSON.parse(readFileSync("../config/test.json", "utf8")))
const text = (...words: string[]) => ({ root: { type: "root", format: "", indent: 0, version: 1, direction: "ltr", children: words.map((w) => ({ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", textFormat: 0, children: [{ type: "text", text: w, format: 1, detail: 0, mode: "normal", style: "", version: 1 }] })) } })
const publish = (who: Caller, id: number, data: object = {}) => who.call("PATCH", `/shops/${id}`, { ...data, _status: "published" })
const draft = (who: Caller, id: number, data: object) => who.call("PATCH", `/shops/${id}?draft=true`, { ...data, _status: "draft" })
const live = async () => Object.fromEntries((await published()).body.storefronts.map((s: { id: string }) => [s.id, s]))

beforeAll(async () => {
  board = await startDashboard()
  const { lobby, signIn } = board
  owner = await signIn(board.owner)
  const shops = (await owner.call("GET", "/shops?draft=true&depth=0")).body.docs
  north = shops.find((s: { key: string }) => s.key === "north").id; south = shops.find((s: { key: string }) => s.key === "south").id
  const add = async (name: string, shopsOf: object[]) => {
    const person = lobby.person(name)
    const made = await owner.call("POST", "/staff", { name, person: person.id, shops: shopsOf })
    expect(made.status).toBe(201)
    return signIn(person)
  }
  editor = await add("Kojo Editor", [{ shop: north, role: "editor" }])
  publisher = await add("Esi Publisher", [{ shop: north, role: "publisher" }, { shop: south, role: "editor" }])
  stranger = await signIn(lobby.person("Yaw Stranger"))
})
afterAll(() => board?.stop())

let page: number
describe("coming in", () => {
  it("shows nothing without a sign-in", async () => {
    for (const path of ["/shops", "/pages", "/articles", "/staff", "/shops/versions"]) expect((await fetch(`${ORIGIN}/api${path}`)).status, path).toBe(403)
    expect((await fetch(`${ORIGIN}/published`)).status).toBe(401)
    const page = await (await fetch(`${ORIGIN}/admin`, { redirect: "manual" })).text()
    expect(page).toContain("/admin/login"); expect(page).not.toContain("North Tools")
    expect((await fetch(`${ORIGIN}/api/staff/first-register`, { method: "POST" })).status).toBeGreaterThanOrEqual(400)
  })
  it("tells a person AccessLobby has not approved what to do, and lets them no further", async () => {
    const { lobby } = board
    lobby.state.refuse = "application_entry_denied"; lobby.state.person = lobby.person("Adjoa Unapproved")
    try {
      const asked = await fetch(`${ORIGIN}/auth/sign-in?returnTo=/admin`, { redirect: "manual" })
      const cookie = asked.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ")
      const answer = await fetch(lobby.approve(asked.headers.get("location")!), { redirect: "manual", headers: { cookie } })
      expect(answer.status).toBe(403); expect(await answer.text()).toContain("you are not approved for this dashboard")
      expect(answer.headers.getSetCookie().filter((c) => c.startsWith("al-session=") && !/max-age=0/i.test(c))).toEqual([])
    } finally { lobby.state.refuse = null }
  })
  it("gives a person who only signed in no access, and tells them their number", async () => {
    expect((await stranger.call("GET", "/shops")).status).toBe(403)
    expect(await (await stranger.go("/admin/login")).text()).toContain("You have no access yet")
  })
  it("refuses a request that another website made with this browser", async () => {
    expect((await owner.call("PATCH", `/shops/${north}?draft=true`, { name: "Stolen" }, { origin: "https://evil.localhost" })).status).toBe(403)
    expect((await owner.call("GET", "/shops", undefined, { "sec-fetch-site": "same-site", "sec-fetch-mode": "cors" })).status).toBe(403)
  })
  it("ends with signing out", async () => {
    const again = await board.signIn(board.owner), had = new Map(again.jar)
    expect((await again.call("GET", "/shops")).status).toBe(200)
    await again.go("/auth/sign-out", { method: "POST" })
    for (const [k, v] of had) again.jar.set(k, v)
    expect((await again.call("GET", "/shops")).status).toBe(403)
  })
})

describe("the first import", () => {
  it("copies the file's shops as drafts, and publishes none", async () => {
    const { body } = await published()
    expect(body.storefronts).toEqual([])
    // What only the server's file may say stays there (docs/architecture/SELLING-ABROAD.md). The shop takes it from its file, whatever the dashboard sends.
    const kept = file.map((s) => ({ ...s, abroad: {}, payments: s.payments.map(({ currencies: _, chargedIn: __, ...way }) => way) }))
    const drafts = parseStorefronts(body.drafts)
    expect(drafts).toEqual(kept.sort((a, b) => a.id.localeCompare(b.id)))
    expect(merge(file, file, { storefronts: drafts, drafts: [] }).list.find((s) => s.id === "north")).toMatchObject({ abroad: file[0]!.abroad, payments: file[0]!.payments })
  })
})

describe("roles", () => {
  it("lets an editor save a draft, and not publish, unpublish, restore or delete", async () => {
    // The test shop's rates come from this computer, without https. The dashboard doesn't take that.
    const first = await publish(owner, north)
    expect(first.status).toBe(400); expect(JSON.stringify(first.body)).toContain("Address of the exchange rates")
    expect((await publish(owner, north, { selling: { ratesUrl: null } })).status).toBe(200)
    expect((await draft(editor, north, { look: { tagline: "From the editor" } })).status).toBe(200)
    expect((await live()).north.brand.tagline).toBeUndefined()
    expect((await publish(editor, north)).status).toBe(403)
    expect((await editor.call("PATCH", `/shops/${north}`, { _status: "draft" })).status).toBe(403)
    expect((await editor.call("PATCH", `/shops/${north}`, { name: "No status" })).status).toBe(403)
    expect((await editor.call("PATCH", "/shops?where[name][exists]=true", { _status: "published" })).body.docs ?? []).toEqual([])
    const versions = (await editor.call("GET", `/shops/versions?where[parent][equals]=${north}&limit=50`)).body.docs
    expect(versions.length).toBeGreaterThan(1)
    for (const v of versions) expect((await editor.call("POST", `/shops/versions/${v.id}`)).status).toBe(403)
    for (const who of [editor, publisher, owner]) expect((await who.call("DELETE", `/shops/${north}`)).status).toBe(403)
    expect(Object.keys(await live())).toEqual(["north"])
  })
  it("lets a publisher publish looks and words, and writes down who did", async () => {
    const done = await publish(publisher, north, { look: { tagline: "Now public" } })
    expect(done.status).toBe(200); expect(done.body.doc.changedBy.name).toBe("Esi Publisher")
    expect((await live()).north.brand.tagline).toEqual({ en: "Now public" })
  })
  it("lets a publisher teach the search words that mean the same, and refuses a group of one", async () => {
    expect((await live()).north.search).toBeUndefined()
    const { content } = (await owner.call("GET", `/shops/${north}?draft=true&depth=0`)).body, taught = (words: string[]) => ({ content: { ...content, synonyms: words.map((w) => ({ words: w })) } })
    expect((await publish(publisher, north, taught(["spanner, wrench", "spanner"]))).status).toBe(400)
    expect((await publish(publisher, north, taught(["spanner, wrench", "cutting disc,cut off wheel"]))).status).toBe(200)
    const { search } = (await live()).north; expect(search).toEqual({ synonyms: [["spanner", "wrench"], ["cutting disc", "cut off wheel"]] })
    Object.assign(process.env, { MEDUSA_URL: "x", NORTH_KEY: "x", SOUTH_KEY: "x", NORTH_EDGE_KEY: "x" })
    expect(merge(file, file, { storefronts: [(await live()).north], drafts: [] }).list.find((s) => s.id === "north")).toMatchObject({ search })
  })
  it("lets a publisher set a design's own settings, kept for each design apart and just as typed", async () => {
    const themeSettings = { clay: { line: "", perRow: 3 }, volt: { bar: "#0F6B6B" } }
    expect((await publish(publisher, north, { look: { themeSettings } })).status).toBe(200)
    const { north: record } = await live()
    expect(record.themeSettings).toEqual(themeSettings)
    expect(parseStorefronts([record])[0]!.themeSettings).toEqual(themeSettings)
    expect((await publish(publisher, north, { look: { themeSettings: null } })).status).toBe(200)
    expect((await live()).north).not.toHaveProperty("themeSettings")
  })
  it("keeps addresses, countries, payments and connections for the owner", async () => {
    const before = (await live()).north
    const theirs = { address: { publicOrigin: "https://evil.test" }, selling: { checkoutCountries: ["ng"], payments: [] }, connection: { urlEnv: "OTHER_MEDUSA_URL", signIn: { clientId: "x" } }, key: "south" }
    await publish(publisher, north, theirs)
    expect((await live()).north).toEqual(before)
    // The owner's own unfinished change must not go out because a publisher pressed the button.
    expect((await draft(owner, north, { selling: { checkoutCountries: ["gh", "us", "ng"] } })).status).toBe(200)
    const tried = await publish(publisher, north, { look: { tagline: "Again" } })
    expect(tried.status).toBe(403); expect(JSON.stringify(tried.body)).toContain("Only the platform owner")
    expect((await live()).north).toEqual(before)
    expect((await publish(owner, north, { selling: { checkoutCountries: ["gh", "us"] } })).status).toBe(200)
  })
  it("lets only the owner connect a newsletter, and refuses half of one", async () => {
    const newsletter = { list: 7, from: "news@north.test", urlEnv: "NEWSLETTER_URL", keyEnv: "NEWSLETTER_KEY" }
    expect((await publish(publisher, north, { connection: { newsletter } })).status).toBe(200)
    expect((await live()).north.newsletter).toBeUndefined()
    const half = await publish(owner, north, { connection: { newsletter: { ...newsletter, from: null } } })
    expect(half.status).toBe(400); expect(JSON.stringify(half.body)).toContain("Newsletter")
    expect((await publish(owner, north, { connection: { newsletter } })).status).toBe(200)
    const { north: now } = await live()
    expect(now.newsletter).toEqual(newsletter); expect(parseStorefronts([now])[0]!.newsletter).toMatchObject({ dailyLimit: 100 })
    expect((await publish(owner, north, { connection: { newsletter: { list: null, from: null, urlEnv: null, keyEnv: null } } })).status).toBe(200)
    expect((await live()).north.newsletter).toBeUndefined()
  })
  it("lets a publisher bring back an old look, but not the payments that went with it", async () => {
    const count = async () => (await owner.call("GET", `/shops/versions?where[parent][equals]=${north}&sort=-updatedAt&limit=1`)).body.docs[0].id
    expect((await publish(owner, north, { look: { tagline: "Old look" }, selling: { checkoutCountries: ["gh", "us", "ng"] } })).status).toBe(200)
    const old = await count()
    expect((await publish(owner, north, { look: { tagline: "New look" }, selling: { checkoutCountries: ["gh", "us"] } })).status).toBe(200)
    expect((await publisher.call("POST", `/shops/versions/${old}`)).status).toBe(200)
    expect((await live()).north).toMatchObject({ checkoutCountries: ["gh", "us"], brand: { tagline: { en: "Old look" } } })
  })
  it("lets nobody but the owner add shops or staff, or raise their own rights", async () => {
    for (const who of [editor, publisher]) {
      expect((await who.call("POST", "/shops", { name: "X", key: "x" })).status).toBe(403)
      expect((await who.call("POST", "/staff", { name: "X", person: board.lobby.person("X").id, platform: true })).status).toBe(403)
      const me = (await who.call("GET", "/staff/me")).body.user
      expect((await who.call("PATCH", `/staff/${me.id}`, { platform: true })).status).toBe(403)
      expect((await who.call("GET", "/staff")).body.totalDocs).toBe(1)
    }
  })
})

it("keeps no keys while this dashboard has no VAULT_KEY", async () => {
  const tried = await owner.call("POST", "/keys", { shop: north, kind: "medusa", value: "pk_north" })
  expect(tried.status).toBe(503); expect(JSON.stringify(tried.body)).toContain("Not switched on"); expect((await owner.call("GET", "/keys")).body.totalDocs).toBe(0)
})

describe("one brand and another", () => {
  it("shows and changes only a person's own shops", async () => {
    const seen = (await editor.call("GET", "/shops?draft=true")).body.docs
    expect(seen.map((s: { key: string }) => s.key)).toEqual(["north"])
    expect((await editor.call("GET", `/shops/${south}`)).status).toBeGreaterThanOrEqual(403)
    expect((await draft(editor, south, { name: "Mine now" })).status).toBeGreaterThanOrEqual(403)
    expect((await editor.call("GET", `/shops/versions?where[parent][equals]=${south}`)).body.docs).toEqual([])
    expect((await editor.call("GET", "/shops?where[connection.publishableKeyEnv][equals]=SOUTH_KEY")).body.docs).toEqual([])
  })
  it("keeps pages in their shop", async () => {
    const made = await publisher.call("POST", "/pages?draft=true", { shop: south, name: "returns", title: "South returns", body: text("South words") })
    expect(made.status).toBe(201); page = made.body.doc.id
    expect((await editor.call("GET", `/pages/${page}?draft=true`)).status).toBeGreaterThanOrEqual(403)
    expect((await editor.call("GET", "/pages/versions")).body.docs).toEqual([])
    expect((await editor.call("PATCH", `/pages/${page}?draft=true`, { title: "Changed" })).status).toBeGreaterThanOrEqual(403)
    expect((await editor.call("POST", "/pages?draft=true", { shop: south, name: "mine", title: "x", body: text("x") })).status).toBeGreaterThanOrEqual(400)
    // Moving a page is refused quietly: it stays where it is.
    await owner.call("PATCH", `/pages/${page}?draft=true`, { shop: north })
    expect((await owner.call("GET", `/pages/${page}?draft=true&depth=0`)).body.shop).toBe(south)
    const drafts = Object.fromEntries((await published()).body.drafts.map((s: any) => [s.id, s.content.pages.map((p: any) => p.name)]))
    expect(drafts).toEqual({ north: [], south: ["returns"] })
  })
  it("lets an editor of a shop save its page but not publish it", async () => {
    expect((await publisher.call("PATCH", `/pages/${page}`, { _status: "published" })).status).toBe(403)
    expect((await publisher.call("DELETE", `/pages/${page}`)).status).toBeGreaterThanOrEqual(403)
  })
  it("puts out a shop with its pages, which the shop accepts", async () => {
    expect((await owner.call("PATCH", `/pages/${page}`, { _status: "published" })).status).toBe(200)
    expect((await publish(owner, south, { content: { notice: "Closed on Friday", footer: [{ label: "Returns", to: "/pages/returns" }] } })).status).toBe(200)
    const south_ = (await live()).south
    expect(south_.content).toEqual({ notice: { text: { en: "Closed on Friday" } }, menu: [], home: [], pictures: [], footer: [{ label: { en: "Returns" }, to: "/pages/returns" }],
      pages: [{ name: "returns", title: { en: "South returns" }, body: { en: [{ kind: "paragraph", text: [{ text: "South words", bold: true }] }] } }], articles: [] })
    Object.assign(process.env, { MEDUSA_URL: "x", NORTH_KEY: "x", SOUTH_KEY: "x", NORTH_EDGE_KEY: "x" })
    const { list, refused } = merge(file, file, (await published()).body, "http://localhost:3390")
    expect(refused).toEqual({}); expect(list.map((s) => s.id).sort()).toEqual(["north", "north--draft", "south", "south--draft"])
  })
})

describe("words for search engines", () => {
  const paint = { kind: "category", handle: "paint", title: "Paint for every wall in {country}", intro: "Bright and long lasting." }
  it("puts out what a publisher says about a list and a page, and the shop accepts it", async () => {
    expect((await publish(publisher, north, { search: { homeTitle: "Tools in {country}", lists: [paint, { kind: "brand", handle: "ace", hidden: true }] } })).status).toBe(200)
    expect((await live()).north.seo).toMatchObject({ home: { en: { title: "Tools in {country}" } }, lists: [{ kind: "category", handle: "paint", title: { en: paint.title }, intro: { en: paint.intro } }, { kind: "brand", handle: "ace", hidden: true }] })
    expect(parseStorefronts([(await live()).north])[0]!.seo.lists.map((l) => l.hidden)).toEqual([false, true])
    expect((await owner.call("PATCH", `/pages/${page}`, { hidden: true, _status: "published" })).status).toBe(200)
    expect((await live()).south.content.pages[0].hidden).toBe(true)
    await owner.call("PATCH", `/pages/${page}`, { hidden: false, _status: "published" })
  })
  it("refuses the same list twice", async () => {
    const tried = await publish(publisher, north, { search: { lists: [paint, paint] } })
    expect(tried.status).toBe(400); expect(JSON.stringify(tried.body)).toContain("category paint are there twice")
  })
  it("lets only the owner set how delivery is paid, with one way always on", async () => {
    await publish(publisher, north, { selling: { delivery: { order: false } } }); expect((await live()).north.delivery).toBeUndefined()
    const none = await publish(owner, north, { selling: { delivery: { order: false, rider: false } } }); expect(none.status).toBe(400); expect(JSON.stringify(none.body)).toContain("At least one way must stay on")
    expect((await publish(owner, north, { selling: { delivery: { order: false, rider: true, riderRegions: ["Accra"] } } })).status).toBe(400)
    expect((await publish(owner, north, { selling: { delivery: { order: false, rider: true, riderRegions: ["Greater Accra", "Volta"] } } })).status).toBe(200)
    const [ours] = file; expect((await live()).north.delivery).toEqual({ ways: ["rider"], riderRegions: ["Greater Accra", "Volta"] })
    expect((await publish(publisher, north, { search: { about: null } })).status).toBe(200)
    // Without the rider his regions don't count, but they stay chosen for the next time.
    expect((await publish(owner, north, { selling: { delivery: { order: true, rider: false } } })).status).toBe(200); expect((await live()).north.delivery).toEqual({ ways: ["order"] })
    process.env.SETTINGS_MAY_SELL = "north"
    const followed = merge([ours!], [ours!], (await published()).body).list.find((s) => s.id === "north")!; delete process.env.SETTINGS_MAY_SELL
    expect(followed.delivery.ways).toEqual(["order"])
    expect((await publish(owner, north, { selling: { delivery: { order: true, rider: true } } })).status).toBe(200); expect((await live()).north.delivery.riderRegions).toEqual(["Greater Accra", "Volta"])
    expect((await publish(owner, north, { selling: { delivery: { riderRegions: [] } } })).status).toBe(200); expect((await live()).north.delivery).toBeUndefined()
  })
  it("leaves the rule for returns and the IndexNow number to the platform owner", async () => {
    const rule = { countries: ["gh"], days: 7, paidBy: "customer", how: ["store"] }, had = (await live()).north.seo
    await publish(publisher, north, { selling: { returns: rule }, connection: { indexNowKey: "0123456789abcdef" } })
    expect((await live()).north.seo).toEqual(had)
    expect((await publish(owner, north, { selling: { returns: { countries: ["gh"] } } })).status).toBe(400) // half a rule
    expect((await publish(owner, north, { selling: { returns: rule }, connection: { indexNowKey: "0123456789abcdef" } })).status).toBe(200)
    expect((await live()).north.seo).toMatchObject({ returns: rule, indexNowKey: "0123456789abcdef" })
    expect((await publish(owner, north, { selling: { returns: { countries: [], days: null, paidBy: null, how: [] } }, connection: { indexNowKey: null }, search: { homeTitle: null, lists: [] } })).status).toBe(200)
    expect((await live()).north.seo.returns).toBeUndefined()
  })
})

describe("pictures and the home page", () => {
  const photo = (background: string) => sharp({ create: { width: 3000, height: 1500, channels: 3, background } }).withExif({ IFD0: { Copyright: "Secret place" } }).jpeg().toBuffer()
  const key = { headers: { authorization: `Bearer ${KEY}` } }
  let mine: any, theirs: any
  it("draws an upload again, smaller and without what the camera wrote", async () => {
    const made = await editor.upload(north, "A yellow pump", await photo("#ffcc00"), "Our Pump (1).JPG", "image/jpeg")
    expect(made.status, JSON.stringify(made.body)).toBe(201); mine = made.body.doc
    expect(mine).toMatchObject({ width: 2400, height: 1200, mimeType: "image/webp" }); expect(mine.filename).not.toContain("ump")
    const seen = await editor.go(`/api/pictures/file/${mine.filename}`), bytes = Buffer.from(await seen.arrayBuffer())
    expect(seen.status).toBe(200); expect((await sharp(bytes).metadata()).exif).toBeUndefined(); expect(bytes.toString("latin1")).not.toContain("Secret place")
  })
  it("keeps that a picture was made with AI, and nothing beside it", async () => {
    const ai = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"
    const said = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" dc:rights="Secret name" Iptc4xmpExt:DigitalSourceType="${ai}"/></rdf:RDF></x:xmpmeta>`
    const made = await editor.upload(north, "A drawn banner", await sharp({ create: { width: 60, height: 40, channels: 3, background: "#884400" } }).withXmp(said).png().toBuffer())
    expect(made.status, JSON.stringify(made.body)).toBe(201)
    const bytes = Buffer.from(await (await editor.go(`/api/pictures/file/${made.body.doc.filename}`)).arrayBuffer())
    const kept = (await sharp(bytes).metadata()).xmp?.toString()
    expect(kept).toContain(ai); expect(kept).not.toContain("Secret name")
    expect((await owner.call("DELETE", `/pictures/${made.body.doc.id}`)).status).toBe(200)
  })
  it("refuses what is not a picture, whatever it says it is", async () => {
    for (const [body, name, type] of [["<svg xmlns='http://www.w3.org/2000/svg'><script>1</script></svg>", "a.png", "image/png"], ["hello", "a.jpg", "image/jpeg"], ["<html>", "a.html", "text/html"]] as const)
      expect((await editor.upload(north, "x", Buffer.from(body), name, type)).status, name).toBe(400)
  })
  it("keeps pictures in their shop, and away from strangers", async () => {
    const made = await owner.upload(south, "South's own", await photo("#00aa00")); theirs = made.body.doc
    expect((await editor.upload(south, "Not mine", await photo("#000000"))).status).toBeGreaterThanOrEqual(400)
    expect((await editor.call("GET", "/pictures")).body.docs.map((p: any) => p.id)).toEqual([mine.id])
    expect((await editor.go(`/api/pictures/file/${theirs.filename}`)).status).toBeGreaterThanOrEqual(403)
    expect((await owner.go(`/api/pictures/file/${theirs.filename}`)).status).toBe(200)
    expect((await stranger.go(`/api/pictures/file/${mine.filename}`)).status).toBe(403)
    expect((await stranger.upload(north, "x", await photo("#000000"))).status).toBe(403)
    for (const who of [editor, owner]) expect((await who.call("GET", "/picture-files")).status).toBe(403)
    expect((await fetch(`${ORIGIN}/pictures/${"0".repeat(64)}`)).status).toBe(401)
    // Another shop's picture in this one's draft is never sent to the shop, and can't be published.
    await draft(owner, north, { look: { logo: theirs.id } })
    expect(JSON.stringify((await published()).body.drafts)).not.toContain("south-s-own")
    expect((await publish(owner, north, { look: { logo: theirs.id } })).status).toBe(400)
    await draft(owner, north, { look: { logo: null } })
  })
  it("puts out a logo and a home page that the shop accepts, with the picture's own bytes", async () => {
    const home = [{ blockType: "banner", title: "Pumps are here", text: "All sizes", picture: mine.id, label: "See them", to: "/categories/pumps" }, { blockType: "newest" }, { blockType: "category", handle: "paint", title: "Paint" }, { blockType: "banners", banners: [{ title: "Hoses", picture: mine.id }, { title: "Taps", label: "See taps", to: "/categories/taps" }] }, { blockType: "promises", promises: [{ icon: "delivery", title: "We deliver", text: "In two days", to: "/categories/paint" }, { title: "Pay by phone" }] }, { blockType: "words", title: "Why us", body: text("Since 1990") }]
    expect((await publish(publisher, north, { look: { logo: mine.id, icon: mine.id }, content: { home }, search: { lists: [{ kind: "category", handle: "paint", picture: mine.id }, { kind: "brand", handle: "ace" }] } })).status).toBe(200)
    const { north: shop } = await live(), src = shop.brand.logoUrl
    expect(src).toMatch(/^own:\/\/\/[0-9a-f]{64}\/2400x1200\/our-pump-1\.webp$/); expect(shop.brand.icon).toBe(src)
    expect(shop.content.home).toMatchObject([{ kind: "banner", title: { en: "Pumps are here" }, picture: { src, alt: { en: "A yellow pump" } }, button: { label: { en: "See them" }, to: "/categories/pumps" } }, { kind: "newest" }, { kind: "category", handle: "paint" }, { kind: "banners", banners: [{ title: { en: "Hoses" }, picture: { src } }, { title: { en: "Taps" }, button: { to: "/categories/taps" } }] }, { kind: "promises", promises: [{ icon: "delivery", title: { en: "We deliver" }, text: { en: "In two days" }, to: "/categories/paint" }, { title: { en: "Pay by phone" } }] }, { kind: "words", body: { en: [{ kind: "paragraph" }] } }])
    expect(shop.content.pictures).toEqual([{ kind: "category", handle: "paint", picture: { src, alt: { en: "A yellow pump" } } }])
    expect(parseStorefronts([shop])[0]!.content.home).toHaveLength(6)
    const hash = src.split("/")[3], answer = await fetch(`${ORIGIN}/pictures/${hash}`, key)
    expect(createHash("sha256").update(Buffer.from(await answer.arrayBuffer())).digest("hex")).toBe(hash)
  })
  it("doesn't lose a picture the shop shows, or let an editor change its public words", async () => {
    expect((await owner.call("DELETE", `/pictures/${mine.id}`)).status).toBe(400)
    expect((await editor.call("PATCH", `/pictures/${mine.id}`, { title: "Rude" })).status).toBeGreaterThanOrEqual(403)
    expect((await publisher.call("PATCH", `/pictures/${mine.id}`, { title: "A pump", hash: "0".repeat(64), shop: south })).status).toBe(200)
    expect((await live()).north.content.home[0].picture).toMatchObject({ src: expect.stringContaining(mine.hash ?? "own:"), alt: { en: "A pump" } })
    expect((await publish(owner, north, { look: { logo: null, icon: null }, content: { home: [] } })).status).toBe(200)
    expect((await owner.call("DELETE", `/pictures/${mine.id}`)).status).toBe(400) // the category still shows it
    expect((await publish(owner, north, { search: { lists: [] } })).status).toBe(200)
    expect((await owner.call("DELETE", `/pictures/${mine.id}`)).status).toBe(200)
  })
})

describe("reviews", () => {
  const print = (x: string) => x.repeat(43).slice(0, 43)
  const ask = async (body: object, key = KEY) => { const r = await fetch(`${ORIGIN}/reviews`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) } }
  const seen = async () => (await (await fetch(`${ORIGIN}/reviews`, { headers: { authorization: `Bearer ${KEY}` } })).json()).shops
  const whose = (who: string, shop = "north") => ({ shop, product: "prod_1", by: print(who), proof: print(`${who}1`) })
  const save = (who: string, more: object = {}, shop = "north") => ask({ do: "save", ...whose(who, shop), title: "Paint", stars: 2, words: "Too thin <b>", name: "Ama", lang: "en", ...more })
  const list = async (who: Caller) => (await who.call("GET", "/reviews?depth=0&sort=id")).body.docs as any[]
  const decide = (who: Caller, id: number, data: object) => who.call("PATCH", `/reviews/${id}`, data)

  it("takes none until the owner switches them on, which no publisher can do", async () => {
    expect((await publish(owner, north, { selling: { reviews: false } })).status).toBe(200)
    expect((await save("a")).status).toBe(404)
    await publish(publisher, north, { selling: { reviews: true } }); expect((await live()).north.reviews).toBeUndefined()
    await draft(owner, north, { selling: { reviews: true } }); expect((await publish(publisher, north)).status).toBe(403)
    expect((await publish(owner, north, { selling: { reviews: true } })).status).toBe(200); expect((await live()).north.reviews).toBe(true)
  })
  it("listens only to the shop's server, and only to what fits", async () => {
    expect((await save("a")).status).toBe(200)
    expect((await ask({ do: "find", ...whose("a") }, "wrong")).status).toBe(401); expect((await fetch(`${ORIGIN}/reviews`)).status).toBe(401)
    for (const wrong of [{ stars: 6 }, { stars: 4.5 }, { words: " " }, { words: "x".repeat(2001) }, { name: "x".repeat(41) }, { by: "ama@example.test" }, { lang: "de" }]) expect((await save("b", wrong)).status, JSON.stringify(wrong)).toBe(400)
    expect((await save("b", {}, "nowhere")).status).toBe(404)
  })
  it("keeps one for each person and order, waiting until somebody approves it", async () => {
    expect((await save("a", { state: "shown", stars: 3 })).body.own).toMatchObject({ stars: 3, state: "waiting" })
    // The same order seen from another browser, then the same person with another order.
    await save("a", { by: print("other") }); await save("a", { proof: print("later") })
    expect(await list(owner)).toHaveLength(1); expect(await seen()).toEqual({})
    await Promise.all([1, 2, 3].map(() => save("twice", { stars: 5 }))); expect(await list(owner)).toHaveLength(2)
  })
  it("lets a publisher decide and answer, an editor read, and other shops' staff see nothing", async () => {
    const [one] = await list(owner)
    expect(await list(editor)).toHaveLength(2); expect(one.by).toBeUndefined(); expect(one.proof).toBeUndefined()
    expect((await decide(editor, one.id, { state: "shown" })).status).toBeGreaterThanOrEqual(403)
    expect((await stranger.call("GET", "/reviews")).status).toBe(403); expect((await fetch(`${ORIGIN}/api/reviews`)).status).toBe(403)
    const person = board.lobby.person("Afia South")
    await owner.call("POST", "/staff", { name: "Afia South", person: person.id, shops: [{ shop: south, role: "publisher" }] })
    const other = await board.signIn(person)
    expect(await list(other)).toEqual([]); expect((await decide(other, one.id, { state: "shown" })).status).toBeGreaterThanOrEqual(403)
    expect((await other.call("GET", `/reviews/${one.id}`)).status).toBeGreaterThanOrEqual(403)
    for (const who of [owner, publisher, editor]) expect((await who.call("POST", "/reviews", { shop: north, product: "prod_1", title: "x", stars: 5, words: "Made up", name: "Staff", lang: "en", said: new Date().toISOString(), by: print("s"), proof: print("t") })).status).toBe(403)
    expect((await publisher.call("DELETE", `/reviews/${one.id}`)).status).toBe(403)

    const done = await decide(publisher, one.id, { state: "shown", answer: "Try two coats." })
    expect(done.status, JSON.stringify(done.body)).toBe(200)
    const { north: shown } = await seen()
    expect(shown).toEqual([{ product: "prod_1", stars: one.stars, words: "Too thin <b>", name: "Ama", lang: "en", at: expect.any(String), answer: "Try two coats." }])
  })
  it("never changes what the customer said, and stops a decision about words nobody read", async () => {
    const [one] = await list(owner)
    await decide(owner, one.id, { name: "Somebody", product: "prod_2", shop: south }); expect((await list(owner))[0]).toMatchObject({ name: "Ama", product: "prod_1", shop: north })
    expect((await decide(owner, one.id, { words: "Very good", state: "shown" })).status).toBe(409)
    // The customer changed it: the new words wait, and the answer to the old ones is gone.
    await save("a", { proof: print("later"), words: "Really bad" }); expect(await seen()).toEqual({})
    expect((await list(owner))[0]).toMatchObject({ words: "Really bad", state: "waiting", answer: null })
    expect((await decide(owner, one.id, { words: one.words, stars: one.stars, state: "shown" })).status).toBe(409); expect(await seen()).toEqual({})
  })
  it("wants a reason for a refusal and tells it to the customer, who can delete the review", async () => {
    const [one] = await list(owner), mine = { ...whose("a"), proof: print("later") }
    expect((await decide(owner, one.id, { state: "refused" })).status).toBe(400)
    expect((await decide(owner, one.id, { state: "refused", reason: "few-stars" })).status).toBe(400)
    expect((await decide(owner, one.id, { state: "refused", reason: "off-topic" })).status).toBe(200)
    expect((await ask({ do: "find", ...mine })).body.own).toMatchObject({ state: "refused", reason: "off-topic" })
    expect((await ask({ do: "find", ...whose("nobody") })).body).toEqual({ own: null })
    expect((await ask({ do: "remove", ...mine })).body).toEqual({ own: null }); expect(await list(owner)).toHaveLength(1)
  })
  it("shows none when the shop's reviews are switched off", async () => {
    const [one] = await list(owner); await decide(owner, one.id, { state: "shown" }); expect((await seen()).north).toHaveLength(1)
    await publish(owner, north, { selling: { reviews: false } }); expect(await seen()).toEqual({})
  })
})

describe("totals of visits and orders", () => {
  const day = new Date().toISOString().slice(0, 10), old = new Date(Date.now() - 100 * 86_400_000).toISOString().slice(0, 10)
  const send = async (body: object, key = KEY) => (await fetch(`${ORIGIN}/totals`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })).status
  const row = (more: object = {}) => ({ shop: "north", day, country: "gh", steps: { visit: 3, basket: 2, order: 1 }, sources: { search: 3 }, emptyFor: { "purple ladder": 2, "kofi mensah": 1 }, ...more })
  const batch = (...totals: object[]) => ({ batch: randomUUID(), totals })
  const page = async (who: Caller, query = "") => (await (await who.go(`/admin/totals?${query}`)).text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "")
  const line = (html: string, name: string) => new RegExp(`<th scope="row">${name}</th><td>([^<]*)`).exec(html)?.[1]

  it("adds a batch once, however often it comes, and two at the same time without losing one", async () => {
    const one = batch(row()), others = Array.from({ length: 8 }, () => batch(row({ sources: {}, emptyFor: {} }), row({ country: null, steps: { visit: 1 }, sources: { direct: 1 }, emptyFor: {} })))
    expect(await Promise.all([one, one, one, ...others].map((b) => send(b)))).toEqual(Array(11).fill(204))
    const html = await page(owner, "shop=north&days=7")
    expect(line(html, "Order made")).toBe("9"); expect(line(html, "Began a basket")).toBe("18"); expect(line(html, "Typed, saved, or not said")).toBe("8")
    expect(html).toMatch(/Visits<\/dt><dd>35</); expect(html).toContain("50%")
    expect(await page(owner, "shop=north&days=7&country=gh")).toMatch(/Visits<\/dt><dd>27</)
  })
  it("takes them only from the shop's server, and nothing that has no place", async () => {
    expect(await send(batch(row()), "wrong")).toBe(401)
    for (const wrong of [{ email: "ama@example.test" }, { emptyFor: { "ama@example.test": 1 } }, { steps: { visit: -1 } }, { day: "today" }]) expect(await send(batch(row(wrong)))).toBe(400)
    expect(await send(batch(row({ shop: "nowhere" })))).toBe(204)
    for (const who of [owner, publisher]) for (const slug of ["total-rows", "total-batches"]) expect((await who.call("GET", `/${slug}`)).status).toBe(403)
  })
  it("shows words only once they were searched three times, and deletes them after 90 days", async () => {
    expect(await page(owner, "shop=north")).not.toContain("purple ladder")
    await send(batch(row({ steps: {}, sources: {}, emptyFor: { "purple ladder": 1, constructor: 3 } })))
    const html = await page(owner, "shop=north")
    expect(line(html, "purple ladder")).toBe("3"); expect(line(html, "constructor")).toBe("3"); expect(html).not.toContain("kofi mensah")
    await send(batch(row({ day: old }))); await board.nextDay(); await send(batch(row({ steps: { visit: 1 }, sources: {}, emptyFor: {} })))
    expect(board.sql(`select distinct day, kind from total_rows where day = '${old}' order by kind`)).toEqual([`${old}|source`, `${old}|step`])
  })
  it("shows each person their own shops only, and nobody else anything", async () => {
    expect(await page(editor, "shop=north")).toContain("Where baskets stop")
    const other = await page(editor, "shop=south"); expect(other).not.toContain("South Garden"); expect(other).toContain("Where baskets stop")
    expect(await page(stranger, "shop=north")).not.toContain("Where baskets stop")
    expect(await (await fetch(`${ORIGIN}/admin/totals?shop=north`, { redirect: "manual" })).text()).not.toContain("Where baskets stop")
  })
  it("adds up the pieces sold for shops that show them, over the days staff chose", async () => {
    const sold = async (key = KEY) => { const a = await fetch(`${ORIGIN}/sold`, { headers: { authorization: `Bearer ${key}` } }); return a.ok ? (await a.json()).shops : a.status }
    const bare = { steps: {}, sources: {}, emptyFor: {} }, before = new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10)
    expect(await send(batch(row({ ...bare, sold: { prod_1: 4, prod_2: 1 } }), row({ ...bare, country: "ng", sold: { prod_1: 3 } }), row({ ...bare, day: before, sold: { prod_1: 50 } })))).toBe(204)
    expect(await sold("wrong")).toBe(401); expect(await sold()).toEqual({})
    // Staff of the brand may do this themselves.
    expect((await publish(publisher, north, { signals: { sold: { on: true, least: 5, days: "30" } } })).status).toBe(200)
    expect(await sold()).toEqual({ north: { prod_1: 7 } }); expect((await live()).north.signals).toEqual({ sold: { least: 5, days: 30 } })
    await publish(publisher, north, { signals: { sold: { on: true, least: 5, days: "90" } } }); expect(await sold()).toEqual({ north: { prod_1: 57 } })
    expect(await page(owner, "shop=north")).not.toContain("prod_1")
  })
  it("publishes delivery the same day, the store and customers as staff wrote them, and says what is wrong", async () => {
    const place = (to: string) => ({ on: true, address: "1 Test Street", hours: [{ days: ["sat", "mon"], from: "07:00", to }] })
    expect((await publish(publisher, north, { signals: { place: place("06:00") } })).status).toBe(400)
    expect((await publish(publisher, north, { signals: { sameDay: { on: true, areas: "Accra" } } })).status).toBe(400)
    expect((await publish(publisher, north, { signals: { place: place("17:30"), customers: { on: true, count: 1200 }, viewing: { on: true, least: 4 }, sameDay: { on: true, areas: "Accra", before: "12:00", days: ["mon"] }, business: false } })).status).toBe(200)
    expect((await live()).north.signals).toMatchObject({ customers: 1200, viewing: { least: 4 }, business: false, sameDay: { areas: { en: "Accra" }, before: "12:00", days: ["mon"] }, place: { address: "1 Test Street", hours: [{ from: "07:00", to: "17:30" }] } })
    expect((await publish(publisher, north, { signals: { google: { on: true, url: "https://maps.example.com/x", rating: 4.6 } } })).status).toBe(400)
    expect((await publish(publisher, north, { signals: { area: "Greater Accra", marks: ["visa", "mtn"], google: { on: true, url: "https://maps.example.com/x", rating: 4.6, count: 320 } }, look: { words: "cart" } })).status).toBe(200)
    expect((await live()).north).toMatchObject({ signals: { area: { en: "Greater Accra" }, marks: ["visa", "mtn"], google: { rating: 4.6, count: 320 } }, brand: { words: "cart" } })
    await publish(publisher, north, { signals: { customers: { on: false } } }); expect((await live()).north.signals.customers).toBeUndefined()
  })
  it("is switched on by the platform owner alone", async () => {
    await publish(publisher, north, { selling: { measure: true } }); expect((await live()).north.measure).toBeUndefined()
    expect((await publish(owner, north, { selling: { measure: true } })).status).toBe(200); expect((await live()).north.measure).toBe(true)
  })
})

describe("articles", () => {
  let mine: number, theirs: number, photo: any
  const add = (who: Caller, shop: number, title: string, more: object = {}, how = "?draft=true") => who.call("POST", `/articles${how}`, { shop, title, body: text("Some words"), date: "2026-01-02T08:00:00.000Z", ...more })
  it("are written by an editor, named after their title, and made public by a publisher", async () => {
    photo = (await editor.upload(north, "A brush", await sharp({ create: { width: 900, height: 600, channels: 3, background: "#123456" } }).png().toBuffer())).body.doc
    const made = await add(editor, north, "How to choose a brush?", { picture: photo.id, description: "Which one, and why." })
    expect(made.status, JSON.stringify(made.body)).toBe(201); mine = made.body.doc.id; expect(made.body.doc.name).toBe("how-to-choose-a-brush")
    expect((await editor.call("PATCH", `/articles/${mine}`, { _status: "published" })).status).toBe(403)
    expect((await live()).north.content.articles).toEqual([])
    expect((await publisher.call("PATCH", `/articles/${mine}`, { _status: "published", updated: "2026-02-03T08:00:00.000Z" })).status).toBe(200)
    const [article] = (await live()).north.content.articles
    expect(article).toEqual({ name: "how-to-choose-a-brush", title: { en: "How to choose a brush?" }, description: { en: "Which one, and why." }, picture: { src: expect.stringMatching(/^own:/), alt: { en: "A brush" } }, date: "2026-01-02T08:00:00.000Z", updated: "2026-02-03T08:00:00.000Z", body: { en: [{ kind: "paragraph", text: [{ text: "Some words", bold: true }] }] } })
    expect((await editor.call("DELETE", `/articles/${mine}`)).status).toBeGreaterThanOrEqual(403)
    expect((await owner.call("DELETE", `/pictures/${photo.id}`)).status).toBe(400)
  })
  it("stay in their shop, unseen by another shop's staff", async () => {
    const made = await add(owner, south, "Southern secrets"); theirs = made.body.doc.id
    expect((await fetch(`${ORIGIN}/api/articles`)).status).toBe(403); expect((await stranger.call("GET", "/articles")).status).toBe(403)
    expect((await editor.call("GET", "/articles?draft=true")).body.docs.map((a: any) => a.id)).toEqual([mine])
    expect((await editor.call("GET", `/articles/${theirs}?draft=true`)).status).toBeGreaterThanOrEqual(403)
    expect(JSON.stringify((await editor.call("GET", "/articles/versions?limit=50")).body)).not.toContain("Southern")
    expect((await editor.call("PATCH", `/articles/${theirs}?draft=true`, { title: "Changed" })).status).toBeGreaterThanOrEqual(403)
    expect((await add(editor, south, "Not mine")).status).toBeGreaterThanOrEqual(400)
    // An editor in that shop, and a publisher only in the other one.
    expect((await publisher.call("PATCH", `/articles/${theirs}`, { _status: "published" })).status).toBe(403)
    await owner.call("PATCH", `/articles/${theirs}?draft=true`, { shop: north })
    expect((await owner.call("GET", `/articles/${theirs}?draft=true&depth=0`)).body.shop).toBe(south)
    const { drafts, storefronts } = (await published()).body, names = (list: any[]) => Object.fromEntries(list.map((s) => [s.id, s.content.articles.map((a: any) => a.name)]))
    expect(names(drafts)).toEqual({ north: ["how-to-choose-a-brush"], south: ["southern-secrets"] }); expect(names(storefronts)).toEqual({ north: ["how-to-choose-a-brush"], south: [] })
    // Another shop's picture is never sent out with an article.
    const tried = await owner.call("PATCH", `/articles/${theirs}`, { picture: photo.id, _status: "published" })
    expect(tried.status).toBe(400); expect((await live()).south.content.articles).toEqual([])
  })
  it("don't hold back the shop's draft while one is only begun", async () => {
    expect((await editor.call("POST", "/articles?draft=true", { shop: north, title: "", date: null })).status).toBe(201)
    expect(parseStorefronts((await published()).body.drafts)[0]!.content.articles).toHaveLength(1)
  })
  it("can't share a name, or go while a link still needs them", async () => {
    expect((await add(publisher, north, "How to choose a brush", { _status: "published" }, "")).status).toBeGreaterThanOrEqual(400)
    expect((await publish(owner, north, { content: { footer: [{ label: "Brushes", to: "/articles/how-to-choose-a-brush" }], home: [{ blockType: "articles", title: "Good to know" }] } })).status).toBe(200)
    expect((await live()).north.content.home).toEqual([{ kind: "articles", title: { en: "Good to know" } }])
    expect((await owner.call("PATCH", `/articles/${mine}`, { _status: "draft" })).status).toBe(400)
    expect((await publish(owner, north, { content: { footer: [], home: [] } })).status).toBe(200)
    expect((await publisher.call("DELETE", `/articles/${mine}`)).status).toBe(200)
    expect((await live()).north.content.articles).toEqual([])
  })
})

describe("what can't be published", () => {
  const refusedFor = async (id: number, data: object, say: string) => {
    const before = await live(), tried = await publish(owner, id, data)
    expect(tried.status).toBe(400); expect(JSON.stringify(tried.body)).toContain(say)
    expect(await live()).toEqual(before) // undone, not half done
  }
  it("a link to a page that isn't there", () => refusedFor(north, { content: { footer: [{ label: "Gone", to: "/pages/gone" }] } }, "the page gone"))
  it("another shop's address", async () => { const n = (await live()).north; await refusedFor(south, { address: { publicOrigin: n.publicOrigin, publicPath: n.publicPath, hosts: n.hosts.map((host: string) => ({ host })) } }, "share the same address") })
  // `check` reads only the shops that have to do with the same host names, so each way to clash is tried here.
  describe("an address that another shop has", () => {
    const at = (origin: string, path: string | null, hosts: string[], former: string[] = []) => ({ address: { publicOrigin: origin, publicPath: path, hosts: hosts.map((host) => ({ host })), former: former.map((host) => ({ host })), ours: true } })
    const put = async (id: number, data: object) => { const a = await publish(owner, id, data); expect(a.status, JSON.stringify(a.body)).toBe(200); parseStorefronts((await published()).body.storefronts) }
    const shared = "north-host.localhost:3100", moving = "moving.localhost:3100", HERE = "http://south.localhost:3100", OWN = "south.localhost:3100"
    let n: any, s: any
    beforeAll(async () => { const now = await live(); n = now.north; s = now.south })
    afterAll(async () => {
      await publish(owner, south, at(s.publicOrigin, s.publicPath || null, s.hosts, s.formerHosts)); await publish(owner, north, { address: { ...at(n.publicOrigin, n.publicPath || null, n.hosts, n.formerHosts).address, edgeKeyEnv: n.edgeKeyEnv } })
      // Leaving an address writes it down as an earlier one. The other tests begin without.
      await publish(owner, south, { address: { former: [] } }); await publish(owner, north, { address: { former: [] } }); const now = await live(); expect([now.north, now.south]).toEqual([n, s])
    })
    it("the same path on one host name of several", () => refusedFor(south, at(HERE, n.publicPath, [OWN, shared]), "share the same address"))
    it("but beside it, above it or inside it is another address, until the path becomes the same", async () => {
      for (const path of [`${n.publicPath}-south`, null, `${n.publicPath}/south`]) { await put(south, at(HERE, path, [OWN, shared])); expect((await live()).south.publicPath, String(path)).toBe(path ?? "") }
      await refusedFor(south, at(HERE, n.publicPath, [OWN, shared]), "share the same address")
      await refusedFor(north, at(n.publicOrigin, `${n.publicPath}/south`, n.hosts), "share the same address")
      await put(south, at(HERE, null, [OWN]))
    })
    it("a host name that moves: only once the first shop has let go of it, and then it is the second one's", async () => {
      const keep = (hosts: string[], former?: string[]) => at(n.publicOrigin, n.publicPath, hosts, former), take = at(HERE, n.publicPath, [OWN, moving])
      await put(north, keep([...n.hosts, moving])); await refusedFor(south, take, "share the same address")
      // It left, and still sends its visitors on from there.
      await put(north, keep(n.hosts)); expect((await live()).north.formerHosts).toEqual([moving])
      await refusedFor(south, take, `The earlier address ${moving} of north belongs to another storefront`)
      await refusedFor(south, at(`http://${moving}`, null, [OWN]), `The earlier address ${moving} of north belongs to another storefront`)
      await put(north, keep(n.hosts, [])); await put(south, take)
      await refusedFor(north, keep([...n.hosts, moving]), "share the same address")
      await refusedFor(north, keep(n.hosts, [moving]), `The earlier address ${moving} of north belongs to another storefront`)
    })
  })
  it("payment in a country with no shop", () => refusedFor(north, { selling: { excludedCountries: ["gh"] } }, "gh is excluded"))
  it("an address that runs code", () => refusedFor(north, { content: { noticeTo: "javascript:alert(1)" } }, "The notice"))
  it("taking away a page that a link still needs", async () => {
    const page = (await owner.call("GET", "/pages?where[name][equals]=returns")).body.docs[0].id
    expect((await owner.call("PATCH", `/pages/${page}`, { _status: "draft" })).status).toBe(400)
    expect((await owner.call("DELETE", `/pages/${page}`)).status).toBe(400)
    expect((await live()).south.content.pages).toHaveLength(1)
  })
})

describe("the answer to the shop", () => {
  it("is not sent again when nothing changed", async () => { const { tag } = await published(); expect((await published({ "if-none-match": tag! })).status).toBe(304) })
  it("needs the whole key", async () => { for (const authorization of ["Bearer", "Bearer x", "test-only-settings"]) expect((await published({ authorization })).status).toBe(401) })
  it("lets a shop be taken back, and an old version be restored by the owner", async () => {
    expect((await publish(owner, north, { name: "Wrong name" })).status).toBe(200)
    const versions = (await owner.call("GET", `/shops/versions?where[and][0][parent][equals]=${north}&where[and][1][version._status][equals]=published&sort=-updatedAt&limit=5`)).body.docs
    const good = versions.find((v: any) => v.version.name === "North Tools")
    const back = await owner.call("POST", `/shops/versions/${good.id}`)
    expect(back, JSON.stringify(back.body)).toMatchObject({ status: 200 })
    expect((await live()).north.name).toBe("North Tools")
    expect((await owner.call("PATCH", `/shops/${north}`, { _status: "draft" })).status).toBe(200)
    expect(Object.keys(await live())).toEqual(["south"])
  })
})

describe("copies", () => {
  it("start a new shop with the look of another, and nothing that is the other brand's own", async () => {
    expect((await publisher.call("POST", `/shops/${north}/duplicate`, { _status: "draft" })).status).toBe(403)
    await draft(owner, north, { look: { phone: "+233 20 000 0000", tagline: "Tools", primary: "#123456" }, content: { menu: [{ label: "All", to: "/products" }], notice: "Closed" } })
    await draft(owner, north, { signals: { place: { on: true, address: "1 Test Street", hours: [] } } })
    const made = await owner.call("POST", `/shops/${north}/duplicate`, { _status: "draft" })
    expect(made.status).toBe(200)
    const id = made.body.doc.id, copy = (await owner.call("GET", `/shops/${id}?draft=true&depth=0&locale=all`)).body, first = (await owner.call("GET", `/shops/${north}?draft=true&depth=0`)).body
    expect(copy).toMatchObject({ key: "north-2", _status: "draft", look: { primary: "#123456", design: first.look.design } }); expect(copy.name).toContain("(copy)")
    expect(copy.content.menu[0].to).toBe("/products")
    for (const own of [copy.look.phone, copy.signals?.place?.address, copy.signals?.google?.url, copy.look.tagline?.en, copy.look.logo, copy.content.notice?.en, copy.address?.publicOrigin, copy.connection?.urlEnv, copy.connection?.publishableKeyEnv, copy.connection?.signIn?.clientId]) expect(own ?? null).toBeNull()
    for (const own of [copy.address?.hosts, copy.selling?.checkoutCountries, copy.selling?.indexedCountries, copy.selling?.payments, copy.search?.lists]) expect(own ?? []).toEqual([])
    // Its short name can be chosen until customers have seen it. North's can't.
    expect((await draft(owner, id, { key: "west" })).body.doc.key).toBe("west")
    expect((await draft(owner, north, { key: "stolen" })).body.doc.key).toBe("north")
    expect((await publish(owner, id)).status).toBeGreaterThanOrEqual(400)
    expect((await published()).body.storefronts.map((s: { id: string }) => s.id)).not.toContain("west")
  })
  it("of a page stay in its shop under a free name", async () => {
    const made = await owner.call("POST", "/pages?draft=true", { shop: north, name: "sizes", title: "Sizes", body: text("Words") })
    const names = []
    for (let i = 0; i < 2; i++) names.push((await editor.call("POST", `/pages/${made.body.doc.id}/duplicate`, { _status: "draft", shop: south })).body.doc)
    expect(names.map((d) => d.name)).toEqual(["sizes-2", "sizes-3"]); expect(names.map((d) => d.shop.id ?? d.shop)).toEqual([north, north])
  })
})

describe("the places a link can go", () => {
  it("are a shop's own, for its own staff", async () => {
    const mine = await editor.call("GET", `/shops/${north}/places`)
    expect(mine.status).toBe(200); expect(mine.body.pages.map((p: { name: string }) => p.name)).toContain("sizes")
    // With each title in its languages, and the links a new menu can start from.
    expect(Object.keys(mine.body.pages[0].titles).length).toBeGreaterThan(0); expect(mine.body.now).toEqual({ menu: expect.any(Array), footer: expect.any(Array) })
    expect((await editor.call("GET", `/shops/${south}/places`)).status).toBe(404)
    expect((await stranger.call("GET", `/shops/${north}/places`)).status).toBeGreaterThanOrEqual(401)
    expect((await fetch(`${ORIGIN}/api/shops/${north}/places`)).status).toBe(401)
  })
})

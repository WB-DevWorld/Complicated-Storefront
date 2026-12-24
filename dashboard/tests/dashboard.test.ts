// The built dashboard, end to end: who may do what, what reaches the shop, and one brand kept apart from another.
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { merge } from "@/lib/published"
import { ORIGIN, published, startDashboard } from "./start"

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

describe("coming in", () => {
  it("shows nothing without a sign-in", async () => {
    for (const path of ["/shops", "/pages", "/staff", "/shops/versions"]) expect((await fetch(`${ORIGIN}/api${path}`)).status, path).toBe(403)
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
    expect(parseStorefronts(body.drafts)).toEqual([...file].sort((a, b) => a.id.localeCompare(b.id)))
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

describe("one brand and another", () => {
  let page: number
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
    expect(south_.content).toEqual({ notice: { text: { en: "Closed on Friday" } }, menu: [], footer: [{ label: { en: "Returns" }, to: "/pages/returns" }],
      pages: [{ name: "returns", title: { en: "South returns" }, body: { en: [{ kind: "paragraph", text: [{ text: "South words", bold: true }] }] } }] })
    Object.assign(process.env, { MEDUSA_URL: "x", NORTH_KEY: "x", SOUTH_KEY: "x", NORTH_EDGE_KEY: "x" })
    const { list, refused } = merge(file, file, (await published()).body, "http://preview.localhost:3390")
    expect(refused).toEqual({}); expect(list.map((s) => s.id).sort()).toEqual(["north", "north--draft", "south", "south--draft"])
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
  it("payment in a country with no shop", () => refusedFor(north, { selling: { excludedCountries: ["gh"] } }, "gh is excluded"))
  it("an address that runs code", () => refusedFor(north, { content: { noticeTo: "javascript:alert(1)" } }, "noticeTo"))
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

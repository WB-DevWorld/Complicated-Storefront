// The menus of several shops over the dashboard's own API: who may do what, what reaches which shop, and nothing of one shop in another.
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, north: number, south: number, third: number
/** Of the shop north. `writer` may write pages and articles, and no menus. `both`: publishes in north, and only drafts in south. */
const who = {} as Record<"owner" | "publisher" | "editor" | "writer" | "orders" | "both" | "southOwner" | "nobody", Caller>
const link = (en: string, to?: string, items?: object[]) => ({ label: { en }, ...(to && { to }), ...(items && { items }) })
const items = [link("Shop", "/products", [link("Brands", "/brands", [link("All of them", "/brands")])]), link("Help", undefined, [link("Follow an order", "/order")])]
let n = 0
const make = (c: Caller, shop: number, has: object = {}, how = "?draft=true") => c.call("POST", `/menus${how}`, { shop, name: `Menu ${++n}`, place: "header", items, ...has })
const change = (c: Caller, id: number, has: object, how = "?draft=true") => c.call("PATCH", `/menus/${id}${how}`, has)
const publish = (c: Caller, id: number, has: object = {}) => change(c, id, { ...has, _status: "published" }, "")
const own = async (shop: number, has: object = {}) => { const made = await make(platform, shop, has); expect(made.status, JSON.stringify(made.body)).toBe(201); return made.body.doc.id as number }
const told = async (kind: "storefronts" | "drafts" = "storefronts") => Object.fromEntries((await published()).body[kind].map((s: any) => [s.id, s])) as Record<string, any>
const words = (menus: any[] | undefined) => (menus ?? []).map((m) => `${m.place}: ${m.items.map((i: any) => i.label.en).join(", ")}`)
const clear = async () => { for (const m of (await platform.call("GET", "/menus?draft=true&limit=200&depth=0")).body.docs) expect((await platform.call("DELETE", `/menus/${m.id}`)).status).toBe(200) }
const no = (x: { status: number }) => { expect(x.status).toBeGreaterThanOrEqual(400); expect(x.status).toBeLessThan(500) }

beforeAll(async () => {
  board = await startDashboard()
  platform = await board.signIn(board.owner)
  const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs, idOf = (key: string) => shops.find((s: any) => s.key === key).id
  north = idOf("north"); south = idOf("south")
  third = (await platform.call("POST", "/shops?draft=true", { name: "Third", key: "third" })).body.doc.id
  for (const shop of [north, south]) { const open = await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null }, _status: "published" }); expect(open.status, JSON.stringify(open.body)).toBe(200) }
  const add = async (name: keyof typeof who, shopsOf: object[]) => { const person = board.lobby.person(name), made = await platform.call("POST", "/staff", { name, person: person.id, shops: shopsOf }); expect(made.status, JSON.stringify(made.body)).toBe(201); who[name] = await board.signIn(person) }
  for (const role of ["owner", "publisher", "editor", "orders"] as const) await add(role, [{ shop: north, role }])
  await add("writer", [{ shop: north, role: "content" }]); await add("both", [{ shop: north, role: "publisher" }, { shop: south, role: "editor" }]); await add("southOwner", [{ shop: south, role: "owner" }])
  who.nobody = await board.signIn(board.lobby.person("Nobody"))
})
afterAll(() => board?.stop())

describe("what each role may do with menus", () => {
  const TABLE: [string, (keyof typeof who)[], (c: Caller, shop: number) => Promise<{ status: number }>][] = [
    ["make one", ["owner", "publisher", "editor", "both"], (c, s) => make(c, s)],
    ["change a draft", ["owner", "publisher", "editor", "both"], async (c, s) => change(c, await own(s), { name: `Other ${++n}` })],
    ["copy one", ["owner", "publisher", "editor", "both"], async (c, s) => c.call("POST", `/menus/${await own(s)}/duplicate?draft=true`, {})],
    ["publish one", ["owner", "publisher", "both"], async (c, s) => publish(c, await own(s))],
    ["make one public at once", ["owner", "publisher", "both"], (c, s) => make(c, s, { _status: "published" }, "")],
    ["take one back", ["owner", "publisher", "both"], async (c, s) => { const id = await own(s); expect((await publish(platform, id)).status).toBe(200); return change(c, id, { _status: "draft" }, "") }],
    ["delete one", ["owner", "publisher", "both"], async (c, s) => c.call("DELETE", `/menus/${await own(s)}`)],
  ]
  for (const [name, roles, what] of TABLE) it(`${name}: ${roles.join(", ")}`, async () => {
    const [here, there]: [string[], string[]] = [[], []]
    for (const [role, caller] of Object.entries(who)) { if ((await what(caller, north)).status < 300) here.push(role); await clear(); if ((await what(caller, south)).status < 300) there.push(role); await clear() }
    expect(here.sort()).toEqual([...roles].sort())
    // In the other shop: its own owner, and whoever has that much there too.
    expect(there.sort()).toEqual(["southOwner", ...(["make one", "change a draft", "copy one"].includes(name) ? ["both"] : [])].sort())
  }, 60_000)
  it("lets somebody read only the menus and versions of their own shops", async () => {
    const [mine, theirs] = [await own(north, { name: "Northern" }), await own(south, { name: "Southern" })]
    for (const c of [who.owner, who.editor, who.publisher, who.writer]) {
      expect((await c.call("GET", "/menus?draft=true&depth=0")).body.docs.map((m: any) => m.id)).toEqual([mine])
      no(await c.call("GET", `/menus/${theirs}?draft=true`))
      expect(JSON.stringify((await c.call("GET", "/menus/versions?limit=100")).body)).not.toContain("Southern")
    }
    for (const c of [who.orders, who.nobody]) no(await c.call("GET", "/menus?draft=true"))
    no(await fetch(`${ORIGIN}/api/menus?draft=true`))
    const [version] = (await platform.call("GET", `/menus/versions?where[parent][equals]=${theirs}`)).body.docs
    no(await who.owner.call("POST", `/menus/versions/${version.id}`, {}))
    await clear()
  })
  it("tells the places and products of a shop only to its own staff", async () => {
    expect((await who.editor.call("GET", `/shops/${north}/places`)).body).toMatchObject({ languages: ["en", "fr"], pages: [] })
    expect((await who.editor.call("GET", `/shops/${north}/find?q=x`)).body).toEqual({ products: [] })
    // Nothing fits, or no shop runs behind the preview address: another test's may. Finding one is tried in together.test.ts.
    expect([[], null]).toContainEqual((await who.editor.call("GET", `/shops/${north}/find?q=drill`)).body.products)
    for (const what of ["places", "find?q=drill"]) { expect((await who.editor.call("GET", `/shops/${south}/${what}`)).status).toBe(404); expect((await who.orders.call("GET", `/shops/${north}/${what}`)).status).toBe(404) }
  })
})

describe("each shop apart", () => {
  it("changes only the record of its own shop, with every step", async () => {
    const before = await told(), a = await own(north), b = await own(south, { items: [link("South only", "/products")] })
    expect(await told()).toEqual(before)
    expect((await publish(who.publisher, a)).status).toBe(200)
    let now = await told(); expect(now.south).toEqual(before.south); expect(words(now.north.content.menus)).toEqual(["header: Shop, Help"])
    expect({ ...now.north, content: { ...now.north.content, menus: undefined } }).toEqual({ ...before.north, content: { ...before.north.content, menus: undefined } })
    expect((await publish(who.southOwner, b)).status).toBe(200)
    const both = await told(); expect(both.north).toEqual(now.north); expect(words(both.south.content.menus)).toEqual(["header: South only"])
    expect(parseStorefronts(Object.values(both))).toHaveLength(2)
    expect((await change(who.publisher, a, { _status: "draft" }, "")).status).toBe(200)
    now = await told(); expect(now.south).toEqual(both.south); expect(now.north).toEqual(before.north)
    expect((await who.southOwner.call("DELETE", `/menus/${b}`)).status).toBe(200)
    expect(await told()).toEqual(before)
    await clear()
  })
  it("never moves a menu to another shop, whoever asks", async () => {
    const id = await own(north)
    for (const c of [platform, who.both, who.owner]) { await change(c, id, { shop: south }); expect((await platform.call("GET", `/menus/${id}?draft=true&depth=0`)).body.shop).toBe(north) }
    await change(who.both, id, { shop: south, _status: "published" }, "")
    expect((await told()).south.content.menus).toBeUndefined()
    await clear()
  })
  it("lets two shops use the same name, and one shop only once", async () => {
    expect((await make(platform, north, { name: "Main" })).status).toBe(201); expect((await make(platform, south, { name: "Main" })).status).toBe(201)
    no(await make(platform, north, { name: "Main" }))
    await clear()
  })
  it("keeps another shop's pages out of its links", async () => {
    // South has the page returns, north has none.
    const id = await own(north, { items: [link("Returns", "/pages/returns")] }), tried = await publish(platform, id)
    expect(tried.status).toBe(400); expect(JSON.stringify(tried.body)).toContain("page returns")
    await clear()
  })
})

describe("what is saved and what is public", () => {
  it("keeps drafts, versions and who changed them, and brings an old one back", async () => {
    const id = await own(north); await publish(who.publisher, id)
    await change(who.editor, id, { items: [link("New", "/products")], _status: "draft" })
    expect(words((await told()).north.content.menus)).toEqual(["header: Shop, Help"]); expect(words((await told("drafts")).north.content.menus)).toEqual(["header: New"])
    await publish(who.publisher, id); expect(words((await told()).north.content.menus)).toEqual(["header: New"])
    const old = (await who.publisher.call("GET", `/menus/versions?where[parent][equals]=${id}&limit=50&depth=0`)).body.docs.find((v: any) => v.version._status === "published" && v.version.items.length === 2)
    no(await who.editor.call("POST", `/menus/versions/${old.id}`, {}))
    expect((await who.publisher.call("POST", `/menus/versions/${old.id}`, {})).status).toBe(200)
    expect(words((await told()).north.content.menus)).toEqual(["header: Shop, Help"])
    await clear()
  })
  it("writes each public change in the history, and no draft", async () => {
    const lines = async () => (await who.owner.call("GET", "/history?limit=500&depth=0")).body.docs.filter((l: any) => l.words.includes("“Told”")), id = await own(north, { name: "Told" })
    expect(await lines()).toEqual([])
    await publish(who.publisher, id); await change(who.publisher, id, { _status: "draft" }, ""); await who.owner.call("DELETE", `/menus/${id}`)
    expect((await lines()).map((l: any) => [l.who, l.words]).reverse()).toEqual([["publisher", "Published the menu “Told”"], ["publisher", "Took back the menu “Told”"], ["owner", "Deleted the menu “Told”"]])
    expect(JSON.stringify((await who.southOwner.call("GET", "/history?limit=500")).body)).not.toContain("Told")
  })
  it("refuses what is no menu, as a draft too", async () => {
    const deep = [link("1", "/a", [link("2", "/a", [link("3", "/a", [link("4", "/a")])])])]
    for (const has of [{ items: "x" }, { items: { a: 1 } }, { items: deep }, { place: "moon" }, { screens: "watch" }, { items: Array(41).fill(link("x", "/x")) }]) expect((await make(who.editor, north, has)).status, JSON.stringify(has).slice(0, 50)).toBe(400)
  })
  it("publishes only links with words and a safe place to go, and names the wrong one", async () => {
    for (const [bad, say] of [[link("Tools"), "“Tools” goes nowhere"], [{ label: {}, to: "/x" }, "Link 1 has no words"], [link("Run", "javascript:alert(1)"), "“Run” goes to an address"], [link("Out", "http://a.test"), "“Out” goes to"]] as const) {
      const id = await own(north, { items: [bad] }), tried = await publish(platform, id)
      expect(tried.status).toBe(400); expect(JSON.stringify(tried.body)).toContain(say); expect((await told()).north.content.menus).toBeUndefined()
    }
    const empty = await publish(platform, await own(north, { items: [] })); expect(empty.status).toBe(400)
    // The shop's draft can still be looked at, without the unfinished links.
    await own(north, { place: "side", items: [link("Fine", "/products"), link("Tools"), { label: {} }] })
    const draft = (await told("drafts")).north; expect(words(draft.content.menus)).toEqual(["side: Fine"]); expect(() => parseStorefronts([{ ...draft }])).not.toThrow()
    await clear()
  })
  it("takes one public menu for a place and screen, and four columns at the bottom", async () => {
    await publish(platform, await own(north)); const second = await publish(platform, await own(north)), phone = await own(north, { screens: "phone" })
    expect(second.status).toBe(400); expect(JSON.stringify(second.body)).toContain("Two menus are for the same place")
    expect((await publish(platform, phone)).status).toBe(200)
    for (const order of [4, 3, 2, 1]) expect((await publish(platform, await own(north, { place: "footer", order, title: `Column ${order}` }))).status).toBe(200)
    expect((await publish(platform, await own(north, { place: "footer" }))).status).toBe(400)
    expect((await told()).north.content.menus.filter((m: any) => m.place === "footer").map((m: any) => m.title.en)).toEqual(["Column 1", "Column 2", "Column 3", "Column 4"])
    expect(parseStorefronts([(await told()).north])[0]!.content.menus).toHaveLength(6)
    await clear()
  })
  it("doesn't let a page go while a menu still links to it", async () => {
    const page = (await platform.call("GET", "/pages?where[name][equals]=returns")).body.docs[0]
    if (!page) return
    const id = await own(south, { items: [link("Returns", "/pages/returns")] }); expect((await publish(platform, id)).status).toBe(200)
    expect((await platform.call("DELETE", `/pages/${page.id}`)).status).toBe(400)
    await clear()
  })
  it("keeps a link to a page's earlier name, in the preview as in the shop", async () => {
    const body = { root: { type: "root", version: 1, direction: null, format: "", indent: 0, children: [{ type: "paragraph", version: 1, direction: null, format: "", indent: 0, textFormat: 0, children: [{ type: "text", version: 1, text: "Words", format: 0, detail: 0, mode: "normal", style: "" }] }] } }
    const made = await platform.call("POST", "/pages", { shop: north, name: "first-name", title: "Named twice", body, _status: "published" }); expect(made.status, JSON.stringify(made.body)).toBe(201)
    expect((await publish(platform, await own(north, { items: [link("Read it", "/pages/first-name"), link("All products", "/products")] }))).status).toBe(200)
    expect((await platform.call("PATCH", `/pages/${made.body.doc.id}`, { name: "second-name", _status: "published" })).status).toBe(200)
    for (const kind of ["storefronts", "drafts"] as const) expect(words((await told(kind)).north.content.menus), kind).toEqual(["header: Read it, All products"])
    // A page that never had this name isn't there, in a draft either.
    await own(north, { place: "side", items: [link("Never", "/pages/never"), link("Fine", "/products")] })
    expect(words((await told("drafts")).north.content.menus)).toContain("side: Fine")
    await clear(); expect((await platform.call("DELETE", `/pages/${made.body.doc.id}`)).status).toBe(200)
  })
  it("goes along in the shop's own download", async () => {
    await own(north, { name: "Along" }); await own(south, { name: "Not along" })
    const file = await (await who.owner.go(`/api/shops/${north}/export`)).json()
    expect(file.menus.map((m: any) => [m.name, m.public])).toEqual([["Along", false]])
    await clear()
  })
  it("a new shop starts with none", async () => { expect((await platform.call("GET", `/menus?draft=true&where[shop][equals]=${third}`)).body.docs).toEqual([]) })
})

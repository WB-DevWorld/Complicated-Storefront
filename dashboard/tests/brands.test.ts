// Brands, roles, invitations and history over the dashboard's own API: what each role gets in its own shop, and nothing in another brand's.
import { createHash } from "node:crypto"
import sharp from "sharp"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest"
import { KEY, LOBBY, ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
type Person = ReturnType<Awaited<ReturnType<typeof startDashboard>>["lobby"]["person"]>
type Role = "platform" | "owner" | "publisher" | "editor" | "orders"
let board: Awaited<ReturnType<typeof startDashboard>>
const who = {} as Record<Role, Caller>, number = {} as Record<string, number>
let north: number, south: number, southOwner: Caller, picture: Buffer, n = 0
const brand = {} as Record<number, number>, page = {} as Record<number, number>, review = {} as Record<number, number>, shown = {} as Record<number, { id: number; filename: string }>
const text = (t: string) => ({ root: { type: "root", format: "", indent: 0, version: 1, direction: "ltr", children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", textFormat: 0, children: [{ type: "text", text: t, format: 0, detail: 0, mode: "normal", style: "", version: 1 }] }] } })
const live = async () => Object.fromEntries((await published()).body.storefronts.map((s: { id: string }) => [s.id, s]))
const people = (caller: Caller, path: string, body: object, headers?: Record<string, string>) => caller.call("POST", path, body, headers)
const invite = async (caller: Caller, role: string, shops: number[]) => { const made = await people(caller, "/people/invite", { role, shops }); expect(made.status, JSON.stringify(made.body)).toBe(200); return (made.body.link as string).split("#")[1]! }
const accept = (caller: Caller, token: string) => people(caller, "/invitation/accept", { token })
const say = (answer: { body: { errors?: { message: string }[] } }) => answer.body?.errors?.[0]?.message ?? ""
const rolesOf = async (person: Person) => ((await who.platform.call("GET", `/staff?depth=0&where[person][equals]=${person.id}`)).body.docs[0]?.shops ?? []).map((s: { shop: number; role: string }) => [s.shop, s.role]).sort()
const lines = async (caller: Caller, shop: number) => (await caller.call("GET", `/history?limit=500&depth=0&where[shop][equals]=${shop}`)).body.docs as { words: string; who: string; brand: number | null }[]
async function add(name: string, shops: object[]) {
  const person = board.lobby.person(name), made = await who.platform.call("POST", "/staff", { name, person: person.id, shops })
  expect(made.status, JSON.stringify(made.body)).toBe(201); number[name] = made.body.doc.id
  return { person, id: made.body.doc.id as number, caller: await board.signIn(person) }
}

beforeAll(async () => {
  board = await startDashboard()
  who.platform = await board.signIn(board.owner)
  const shops = (await who.platform.call("GET", "/shops?draft=true&depth=0")).body.docs
  north = shops.find((s: { key: string }) => s.key === "north").id; south = shops.find((s: { key: string }) => s.key === "south").id
  picture = await sharp({ create: { width: 60, height: 40, channels: 3, background: "#884400" } }).png().toBuffer()
  for (const [shop, key] of [[north, "north"], [south, "south"]] as const) {
    const made = await who.platform.call("POST", "/brands", { name: `${key} company`, contactEmail: `${key}@example.test`, notes: "Pays late" })
    expect(made.status, JSON.stringify(made.body)).toBe(201); brand[shop] = made.body.doc.id
    const open = await who.platform.call("PATCH", `/shops/${shop}`, { brand: brand[shop], selling: { ratesUrl: null, reviews: true }, _status: "published" })
    expect(open.status, JSON.stringify(open.body)).toBe(200)
    page[shop] = (await who.platform.call("POST", "/pages?draft=true", { shop, name: "about", title: "About", body: text("Words") })).body.doc.id
    await who.platform.call("POST", "/articles?draft=true", { shop, name: "first", title: "First", body: text("Words") })
    shown[shop] = (await who.platform.upload(shop, "Something brown", picture)).body.doc
    const hash = (x: string) => createHash("sha256").update(x + key).digest("base64url")
    const sent = await fetch(`${ORIGIN}/reviews`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ do: "save", shop: key, product: "prod_1", by: hash("by"), proof: hash("proof"), title: "Hammer", stars: 4, words: "It works well for me.", name: "Abena", lang: "en" }) })
    expect(sent.status, await sent.text()).toBe(200)
    review[shop] = (await who.platform.call("GET", `/reviews?where[shop][equals]=${shop}`)).body.docs[0].id
  }
  for (const role of ["owner", "publisher", "editor", "orders"] as const) who[role] = (await add(`North ${role}`, [{ shop: north, role }])).caller
  southOwner = (await add("South owner", [{ shop: south, role: "owner" }])).caller
})
afterAll(() => board?.stop())

// ---- The table: what each role may do in its own shop. In another brand's, only the platform owner may do any of it. ----
const ok = (answer: { status: number }) => answer.status < 300
const some = (list: string) => async (c: Caller, shop: number) => { const { status, body } = await c.call("GET", `/${list}${list.includes("?") ? "&" : "?"}where[shop][equals]=${shop}`); return status < 300 && body.docs.length > 0 }
const texts = (kind: "pages" | "articles") => {
  const make = async (c: Caller, shop: number) => c.call("POST", `/${kind}?draft=true`, { shop, name: `x${++n}`, title: `Text ${n}`, body: text("Words"), date: "2026-01-01T00:00:00.000Z" })
  return { make, own: async (shop: number) => (await make(who.platform, shop)).body.doc.id as number }
}
const topicOf = async (shop: number) => (await who.platform.call("POST", "/topics", { shop, title: `Topic ${++n}` })).body.doc.id as number
const pages = texts("pages"), articles = texts("articles")
type Try = (caller: Caller, shop: number) => Promise<boolean>
const ALL: Role[] = ["platform", "owner", "publisher", "editor"], PUBLISH: Role[] = ["platform", "owner", "publisher"], RUN: Role[] = ["platform", "owner"], PLATFORM: Role[] = ["platform"]
const READS: [string, Role[], Try][] = [
  ["read the shop", ALL, async (c, s) => ok(await c.call("GET", `/shops/${s}?draft=true`))],
  ["find the shop in the list", ALL, async (c, s) => { const { body } = await c.call("GET", `/shops?where[id][equals]=${s}`); return (body.docs ?? []).length > 0 }],
  ["read its versions", ALL, async (c, s) => { const { body } = await c.call("GET", `/shops/versions?where[parent][equals]=${s}`); return (body.docs ?? []).length > 0 }],
  ["read its pages", ALL, some("pages?draft=true")], ["read its articles", ALL, some("articles?draft=true")], ["read its topics", ALL, async (c, s) => { await topicOf(s); return some("topics")(c, s) }],
  ["read the pages' versions", ALL, async (c, s) => { const { body } = await c.call("GET", `/pages/versions?where[version.shop][equals]=${s}`); return (body.docs ?? []).length > 0 }],
  ["read its pictures", ALL, some("pictures")], ["open a picture's file", ALL, async (c, s) => (await c.go(`/api/pictures/file/${shown[s]!.filename}`)).status === 200],
  ["read its reviews", ALL, some("reviews")], ["read the places a link can go", ALL, async (c, s) => ok(await c.call("GET", `/shops/${s}/places`))],
  ["read its history", RUN, some("history")], ["read its brand", RUN, async (c, s) => ok(await c.call("GET", `/brands/${brand[s]}`))],
  ["take its data along", RUN, async (c, s) => ok(await c.go(`/api/shops/${s}/export`))],
  ["see its people", RUN, async (c, s) => (await (await c.go(`/admin/people?see=shop&shop=${s === north ? "north" : "south"}`)).text()).includes(`/api/shops/${s}/export`)],
  ["read the notes about its brand", PLATFORM, async (c, s) => (await c.call("GET", `/brands/${brand[s]}`)).body?.notes === "Pays late"],
]
const changed = async (caller: Caller, shop: number, data: object | ((had: string) => object), read: (doc: any) => unknown) => {
  const now = async () => JSON.stringify(read((await who.platform.call("GET", `/shops/${shop}?draft=true&depth=0`)).body)) ?? "", before = await now()
  await caller.call("PATCH", `/shops/${shop}?draft=true`, { ...(typeof data === "function" ? data(before) : data), _status: "draft" })
  return (await now()) !== before
}
const CHANGES: [string, Role[], Try][] = [
  ["save a draft of the shop", ALL, async (c, s) => ok(await c.call("PATCH", `/shops/${s}?draft=true`, { look: { tagline: `Draft ${++n}` }, _status: "draft" }))],
  ["publish the shop", PUBLISH, async (c, s) => { await who.platform.call("PATCH", `/shops/${s}`, { _status: "published" }); return ok(await c.call("PATCH", `/shops/${s}`, { look: { tagline: `Public ${++n}` }, _status: "published" })) }],
  ["write a page", ALL, async (c, s) => ok(await pages.make(c, s))], ["write an article", ALL, async (c, s) => ok(await articles.make(c, s))],
  ["change a page", ALL, async (c, s) => ok(await c.call("PATCH", `/pages/${page[s]}?draft=true`, { title: `Title ${++n}`, _status: "draft" }))],
  ["publish a page", PUBLISH, async (c, s) => ok(await c.call("PATCH", `/pages/${page[s]}`, { _status: "published" }))],
  ["publish an article", PUBLISH, async (c, s) => ok(await c.call("PATCH", `/articles/${await articles.own(s)}`, { _status: "published" }))],
  ["delete a page", PUBLISH, async (c, s) => ok(await c.call("DELETE", `/pages/${await pages.own(s)}`))], ["delete an article", PUBLISH, async (c, s) => ok(await c.call("DELETE", `/articles/${await articles.own(s)}`))],
  ["make a topic", PUBLISH, async (c, s) => ok(await c.call("POST", "/topics", { shop: s, title: `Topic ${++n}` }))],
  ["change a topic", PUBLISH, async (c, s) => ok(await c.call("PATCH", `/topics/${await topicOf(s)}`, { title: `Topic ${++n}` }))], ["delete a topic", PUBLISH, async (c, s) => ok(await c.call("DELETE", `/topics/${await topicOf(s)}`))],
  ["copy a page", ALL, async (c, s) => ok(await c.call("POST", `/pages/${page[s]}/duplicate?draft=true`, {}))],
  ["upload a picture", ALL, async (c, s) => ok(await c.upload(s, "Brown", picture))],
  ["change a picture's words", PUBLISH, async (c, s) => ok(await c.call("PATCH", `/pictures/${shown[s]!.id}`, { title: `Brown ${++n}` }))],
  ["delete a picture", PUBLISH, async (c, s) => ok(await c.call("DELETE", `/pictures/${(await who.platform.upload(s, "Brown", picture)).body.doc.id}`))],
  ["decide about a review", PUBLISH, async (c, s) => ok(await c.call("PATCH", `/reviews/${review[s]}`, { state: "shown" }))],
  ["close and open the shop", RUN, async (c, s) => { const [a, b] = [await people(c, `/shops/${s}/closing`, { closed: true }), await people(c, `/shops/${s}/closing`, { closed: false })]; return ok(a) && ok(b) }],
  ["invite to the shop", RUN, async (c, s) => ok(await people(c, "/people/invite", { role: "editor", shops: [s] }))],
  ["remove somebody from the shop", RUN, async (c, s) => { const { id } = (await who.platform.call("POST", "/staff", { name: `Leaver ${++n}`, person: board.lobby.person("L").id, shops: [{ shop: s, role: "editor" }] })).body.doc; return ok(await people(c, "/people/remove", { staff: id, shop: s })) }],
  ["change the brand's contact", RUN, async (c, s) => ok(await c.call("PATCH", `/brands/${brand[s]}`, { contactPhone: `+23320000${++n}` }))],
  ["change the brand's status, name or notes", PLATFORM, async (c, s) => {
    const read = async () => { const { status, name, notes } = (await who.platform.call("GET", `/brands/${brand[s]}`)).body; return { status, name, notes } }, had = await read()
    await c.call("PATCH", `/brands/${brand[s]}`, { status: "draft", name: "Other", notes: "Other" })
    const now = await read(); await who.platform.call("PATCH", `/brands/${brand[s]}`, had)
    return JSON.stringify(now) !== JSON.stringify(had)
  }],
  ["change the address", PLATFORM, (c, s) => changed(c, s, { address: { publicPath: `/p${++n}` } }, (d) => d.address.publicPath)],
  ["change the countries that may pay", PLATFORM, (c, s) => changed(c, s, (had) => ({ selling: { excludedCountries: had.includes("de") ? ["it"] : ["de"] } }), (d) => d.selling.excludedCountries)],
  ["change the connections", PLATFORM, (c, s) => changed(c, s, { connection: { salesChannelId: `sc_${++n}` } }, (d) => d.connection.salesChannelId)],
  ["give the shop to another brand", PLATFORM, async (c, s) => { const moved = await changed(c, s, { brand: null }, (d) => d.brand); await who.platform.call("PATCH", `/shops/${s}?draft=true`, { brand: brand[s], _status: "draft" }); return moved }],
  ["add staff by hand", PLATFORM, async (c, s) => ok(await c.call("POST", "/staff", { name: `By hand ${++n}`, person: board.lobby.person("H").id, shops: [{ shop: s, role: "editor" }] }))],
  ["make somebody a platform owner", PLATFORM, async (c) => { const { id } = (await who.platform.call("POST", "/staff", { name: `Rising ${++n}`, person: board.lobby.person("R").id })).body.doc; return ok(await c.call("PATCH", `/staff/${id}`, { platform: true })) }],
  ["add a shop", PLATFORM, async (c) => { const { status } = await c.call("POST", "/shops?draft=true", { name: "New", key: `new-${++n}` }); return status !== 403 }],
  ["add a brand", PLATFORM, async (c) => ok(await c.call("POST", "/brands", { name: `Brand ${++n}` }))],
  ["delete a review", [], async (c, s) => c !== who.platform && ok(await c.call("DELETE", `/reviews/${review[s]}`))],
  ["delete the shop", [], async (c, s) => ok(await c.call("DELETE", `/shops/${s}`))], ["delete the brand", [], async (c, s) => ok(await c.call("DELETE", `/brands/${brand[s]}`))],
  ["write, change or delete history", [], async (c, s) => {
    const [line] = (await who.platform.call("GET", `/history?where[shop][equals]=${s}`)).body.docs
    const tried = [await c.call("POST", "/history", { words: "Made up", who: "Me", what: "x", shop: s }), await c.call("PATCH", `/history/${line.id}`, { words: "Other" }), await c.call("DELETE", `/history/${line.id}`)]
    return tried.some(ok)
  }],
  ["reach what is closed to everybody", [], async (c) => {
    const tried = []
    for (const list of ["closings", "invitations", "picture-files", "total-rows", "total-batches"]) tried.push(await c.call("GET", `/${list}`), await c.call("POST", `/${list}`, {}))
    return tried.some(ok)
  }],
]
const ROLES: Role[] = ["platform", "owner", "publisher", "editor", "orders"]
const may = async (what: Try, shop: number) => { const yes: Role[] = []; for (const r of ROLES) if (await what(who[r], shop)) yes.push(r); return yes }

describe("each role, over the API", () => {
  for (const [name, roles, what] of [...READS, ...CHANGES]) {
    it(`${name}: ${roles.join(", ") || "nobody"}`, async () => { expect(await may(what, north)).toEqual(roles) })
    it(`${name}, in another brand's shop: ${roles.filter((r) => r === "platform").join("") || "nobody"}`, async () => { expect(await may(what, south)).toEqual(roles.filter((r) => r === "platform")) })
  }
  it("order staff are told the shop's name and nothing more of it", async () => {
    const home = await (await who.orders.go("/admin")).text()
    expect(home).toContain("You look after the orders of"); expect(home).not.toContain("?preview="); expect(home).not.toContain("South Garden")
    expect(await (await who.orders.go("/admin/totals?shop=north")).text()).toContain("You don&#x27;t see the numbers of any shop")
    const owner = await (await who.owner.go("/admin")).text()
    expect(owner).toMatch(/\/north\/[a-z]{2}\/[a-z]{2}\?preview=/); expect(owner).not.toMatch(/\/south[/?]/)
  })
  it("a search can't tell where a colleague works elsewhere, their email or their number", async () => {
    const both = await add("Works Twice", [{ shop: north, role: "publisher" }, { shop: south, role: "editor" }])
    expect((await both.caller.call("PATCH", `/shops/${north}?draft=true`, { look: { tagline: "Mine" }, _status: "draft" })).status).toBe(200)
    for (const field of [`changedBy.shops.shop][equals]=${south}`, "changedBy.email][exists]=true", "changedBy.person][exists]=true"]) {
      const { status, body } = await who.editor.call("GET", `/shops?draft=true&where[${field}`)
      expect(status >= 400 || body.docs.length === 0, field).toBe(true)
    }
    const page = await (await who.owner.go("/admin/people?shop=north")).text()
    expect(page).toContain("Works Twice"); expect(page).not.toContain("South Garden"); expect(page).not.toContain(both.person.id); expect(page).not.toContain(both.person.email)
    expect((await who.owner.call("GET", `/staff/${both.id}`)).status).toBeGreaterThanOrEqual(403)
    const me = (await both.caller.call("GET", "/staff/me?depth=0")).body.user; expect(me.shops).toHaveLength(2)
  })
  it("notes about open forms stay in their shop", async () => {
    board.sql(`insert into payload_locked_documents (id) values (901), (902)`)
    board.sql(`insert into payload_locked_documents_rels (parent_id, path, pages_id) values (901, 'document', ${page[north]}), (902, 'document', ${page[south]})`)
    board.sql(`insert into payload_locked_documents_rels (parent_id, path, staff_id) values (901, 'user', ${number["North owner"]}), (902, 'user', ${number["South owner"]})`)
    const ids = async (c: Caller) => ((await c.call("GET", "/payload-locked-documents?depth=0")).body.docs ?? []).map((d: { id: number }) => d.id).filter((x: number) => x > 900)
    expect(await ids(who.platform)).toEqual(expect.arrayContaining([901, 902])); expect(await ids(who.editor)).toEqual([901]); expect(await ids(who.orders)).toEqual([]); expect(await ids(southOwner)).toEqual([902])
    expect(ok(await who.editor.call("DELETE", "/payload-locked-documents/902"))).toBe(false)
    expect(ok(await who.editor.call("POST", "/payload-locked-documents", { document: { relationTo: "pages", value: page[south] }, user: { relationTo: "staff", value: number["North editor"] } }))).toBe(false)
    expect(ok(await who.editor.call("DELETE", "/payload-locked-documents/901"))).toBe(true)
  })
})

describe("closing", () => {
  it("shuts one shop at its next question, without putting anybody's draft out", async () => {
    await who.platform.call("PATCH", `/shops/${north}`, { look: { tagline: "Public words" }, _status: "published" })
    await who.editor.call("PATCH", `/shops/${north}?draft=true`, { look: { tagline: "Unfinished" }, _status: "draft" })
    const before = await published(), was = before.body.storefronts.find((s: { id: string }) => s.id === "north")
    expect(was).not.toHaveProperty("closed")
    expect(ok(await people(who.owner, `/shops/${north}/closing`, { closed: true }))).toBe(true)
    const shut = await published({ "if-none-match": before.tag! })
    expect(shut.status).toBe(200); expect(shut.tag).not.toBe(before.tag)
    expect(shut.body.storefronts.find((s: { id: string }) => s.id === "north")).toEqual({ ...was, closed: true })
    expect(shut.body.storefronts.find((s: { id: string }) => s.id === "south")).not.toHaveProperty("closed")
    expect(JSON.stringify(shut.body.drafts)).not.toContain('"closed":true')
    // A shop that is closed can still be changed and published by those who may.
    expect(ok(await who.publisher.call("PATCH", `/shops/${north}`, { look: { tagline: "Public words" }, _status: "published" }))).toBe(true)
    expect((await live()).north.closed).toBe(true)
    expect(ok(await people(who.owner, `/shops/${north}/closing`, { closed: false }))).toBe(true)
    expect((await live()).north).toEqual(was)
  })
  it("refuses it from another website", async () => {
    expect((await people(who.owner, `/shops/${north}/closing`, { closed: true }, { origin: "https://evil.localhost" })).status).toBe(403)
    expect((await who.owner.go(`/api/shops/${north}/closing`, { method: "POST", body: "closed=true", headers: { "content-type": "text/plain" } })).status).toBe(403)
    expect((await live()).north.closed).toBeUndefined()
  })
  it("comes with suspending a brand: its people only look, and choosing active undoes it", async () => {
    // Every role tries every action, so this takes long. Whatever fails here, the tests after this one need the brand open.
    onTestFinished(async () => { await who.platform.call("PATCH", `/brands/${brand[north]}`, { status: "active" }) })
    for (const status of ["suspended", "closed"]) {
      const { tag } = await published()
      expect(ok(await who.platform.call("PATCH", `/brands/${brand[north]}`, { status }))).toBe(true)
      const now = await published({ "if-none-match": tag! }); expect(now.status).toBe(status === "suspended" ? 200 : 304)
      expect((await live()).north.closed).toBe(true); expect((await live()).south.closed).toBeUndefined()
      if (status === "closed") break
      for (const [name, roles, what] of READS) expect(await may(what, north), name).toEqual(roles)
      for (const [name, roles, what] of CHANGES) expect(await may(what, north), name).toEqual(roles.filter((r) => r === "platform"))
    }
    // The table above made drafts as the platform owner; the brand is still closed.
    expect(ok(await people(who.owner, `/shops/${north}/closing`, { closed: false }))).toBe(false)
    expect(ok(await who.platform.call("PATCH", `/brands/${brand[north]}`, { status: "active" }))).toBe(true)
    expect((await live()).north.closed).toBeUndefined()
    expect(ok(await who.editor.call("PATCH", `/shops/${north}?draft=true`, { look: { tagline: "Back" }, _status: "draft" }))).toBe(true)
    const said = (await lines(who.owner, north)).map((l) => l.words)
    for (const s of ["suspended", "closed", "active"]) expect(said).toContain(`The brand north company is now ${s}`)
  }, 90_000)
  it("doesn't come back with an old version of the shop", async () => {
    const [old] = (await who.platform.call("GET", `/shops/versions?where[parent][equals]=${north}&where[version.brand][equals]=${brand[north]}&where[version._status][equals]=published&limit=1&depth=0`)).body.docs
    await who.platform.call("PATCH", `/shops/${north}`, { brand: null, _status: "published" })
    expect((await who.platform.call("POST", `/shops/versions/${old.id}`)).status).toBe(200)
    expect((await who.platform.call("GET", `/shops/${north}?draft=true&depth=0`)).body.brand ?? null).toBeNull()
    expect(ok(await who.platform.call("PATCH", `/shops/${north}`, { brand: brand[north], _status: "published" }))).toBe(true)
  })
  it("leaves the brand's contact to somebody who runs all of its shops", async () => {
    const more = await add("Runs One", [{ shop: north, role: "owner" }])
    await who.platform.call("PATCH", `/shops/${south}?draft=true`, { brand: brand[north], _status: "draft" })
    try {
      expect(ok(await more.caller.call("PATCH", `/brands/${brand[north]}`, { contactName: "Me" }))).toBe(false)
      expect(ok(await more.caller.call("GET", `/brands/${brand[north]}`))).toBe(false)
    } finally { await who.platform.call("PATCH", `/shops/${south}?draft=true`, { brand: brand[south], _status: "draft" }) }
    expect(ok(await more.caller.call("PATCH", `/brands/${brand[north]}`, { contactName: "Me" }))).toBe(true)
  })
})

describe("invitations", () => {
  it("let in a person who isn't staff, once, and only for what was offered", async () => {
    const person = board.lobby.person("Adwoa New"), caller = await board.signIn(person), token = await invite(who.owner, "publisher", [north])
    expect((await caller.call("GET", "/shops")).status).toBe(403)
    expect((await people(caller, "/invitation/look", { token })).body).toEqual({ role: "Publisher", may: ["Changes and publishes everything customers read."], by: "North owner", until: null, shops: ["North Tools"], session: "active", person: "Adwoa New" })
    expect((await caller.call("GET", "/shops")).status).toBe(403) // looking gives nothing
    expect((await accept(caller, token)).status).toBe(200)
    expect(await rolesOf(person)).toEqual([[north, "publisher"]])
    expect((await caller.call("GET", "/shops?draft=true")).body.docs.map((s: { key: string }) => s.key)).toEqual(["north"])
    const again = await board.signIn(board.lobby.person("Second Reader"))
    expect((await accept(again, token)).status).toBe(410); expect((await again.call("GET", "/shops")).status).toBe(403)
    expect((await people(again, "/invitation/look", { token })).status).toBe(410)
    expect((await lines(who.owner, north)).map((l) => [l.who, l.words])).toContainEqual(["Adwoa New", "Adwoa New now works here as publisher, invited by North owner"])
  })
  it("keep only a fingerprint of the link, in the table and in the history", async () => {
    const token = await invite(who.owner, "editor", [north]), all = board.sql("select i::text from invitations i union all select h::text from history h").join("\n")
    expect(all).toContain(createHash("sha256").update(token).digest("hex")); expect(all).not.toContain(token)
  })
  it("need a sign-in, a link that is right, and the dashboard's own page", async () => {
    const token = await invite(who.owner, "editor", [north]), person = board.lobby.person("Kofi Careful"), caller = await board.signIn(person)
    const nobody = await fetch(`${ORIGIN}/api/invitation/accept`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ token }) })
    expect(nobody.status).toBe(401)
    for (const bad of [undefined, "", "x".repeat(43), `${token}x`, { equals: token }, [token]]) expect((await people(caller, "/invitation/accept", { token: bad })).status, String(bad)).toBe(410)
    for (const headers of [{ origin: "https://evil.localhost" }, { origin: "null" }, { "sec-fetch-site": "cross-site" }] as Record<string, string>[]) expect((await people(caller, "/invitation/accept", { token }, headers)).status).toBe(403)
    const bare = await fetch(`${ORIGIN}/api/invitation/accept`, { method: "POST", headers: { cookie: [...caller.jar].map(([k, v]) => `${k}=${v}`).join("; "), "content-type": "application/json" }, body: JSON.stringify({ token }) })
    expect(bare.status).toBe(403); expect(await rolesOf(person)).toEqual([])
    board.lobby.state.down = true
    // The session was checked a moment ago; once that has aged, "can't check" must not become "come in" for ever. Either answer adds nobody else.
    try { expect([200, 503]).toContain((await accept(caller, token)).status) } finally { board.lobby.state.down = false }
  })
  it("work for one of two people who use the link at the same moment", async () => {
    const token = await invite(who.owner, "editor", [north])
    const [a, b] = [board.lobby.person("Fast One"), board.lobby.person("Fast Two")], callers = [await board.signIn(a), await board.signIn(b)]
    const answers = await Promise.all([...callers, ...callers].map((c) => accept(c, token)))
    expect(answers.filter(ok)).toHaveLength(1)
    expect([await rolesOf(a), await rolesOf(b)].filter((x) => x.length)).toHaveLength(1)
  })
  it("both count when one new person uses two at the same moment", async () => {
    const tokens = [await invite(who.owner, "editor", [north]), await invite(southOwner, "orders", [south])], person = board.lobby.person("Two Jobs"), caller = await board.signIn(person)
    expect((await Promise.all(tokens.map((t) => accept(caller, t)))).map((x) => x.status)).toEqual([200, 200])
    expect(await rolesOf(person)).toEqual([[north, "editor"], [south, "orders"]].sort())
  })
  it("add to what somebody has, and never take away or lower it", async () => {
    const { person, caller } = await add("Grows Slowly", [{ shop: north, role: "editor" }, { shop: south, role: "publisher" }])
    expect((await accept(caller, await invite(who.owner, "orders", [north]))).status).toBe(200)
    expect(await rolesOf(person)).toEqual([[north, "editor"], [north, "orders"], [south, "publisher"]].sort())
    expect((await accept(caller, await invite(who.owner, "owner", [north]))).status).toBe(200)
    expect(await rolesOf(person)).toEqual([[north, "owner"], [south, "publisher"]].sort())
    const less = await invite(who.owner, "editor", [north]), tried = await accept(caller, less)
    expect(tried.status).toBe(409); expect(say(tried)).toContain("already have this access")
    expect((await accept(who.platform, less)).status).toBe(409)
    expect((await accept(await board.signIn(board.lobby.person("Meant For")), less)).status).toBe(200) // it was not used up
    expect(await rolesOf(person)).toEqual([[north, "owner"], [south, "publisher"]].sort())
  })
  it("offer only a brand's roles, in shops the person runs", async () => {
    for (const body of [{ role: "platform", shops: [north] }, { role: "owner", shops: [] }, { role: "editor", shops: "all" }, { role: "editor", shops: [{ in: [north] }] }]) expect((await people(who.owner, "/people/invite", body)).status, JSON.stringify(body)).toBe(400)
    for (const shops of [[south], [north, south], [999_999]]) expect((await people(who.owner, "/people/invite", { role: "editor", shops })).status).toBe(403)
    expect((await people(who.platform, "/people/invite", { role: "editor", shops: [999_999] })).status).toBe(400)
    const token = await invite(who.owner, "editor", [north]), person = board.lobby.person("Wants More"), caller = await board.signIn(person)
    await people(caller, "/invitation/accept", { token, role: "owner", shops: [south], platform: true })
    expect(await rolesOf(person)).toEqual([[north, "editor"]])
  })
  it("end after seven days, when withdrawn, and when the inviter's own access is gone", async () => {
    const caller = await board.signIn(board.lobby.person("Too Late")), old = await invite(who.owner, "editor", [north])
    board.sql(`update invitations set expires_at = now() - interval '1 second' where token_hash = '${createHash("sha256").update(old).digest("hex")}'`)
    expect((await accept(caller, old)).status).toBe(410)
    const back = await invite(who.owner, "editor", [north]), [id] = board.sql(`select id from invitations where token_hash = '${createHash("sha256").update(back).digest("hex")}'`).map(Number)
    for (const other of [southOwner, who.publisher, who.orders]) expect(ok(await people(other, "/people/withdraw", { id }))).toBe(false)
    expect(ok(await people(who.owner, "/people/withdraw", { id }))).toBe(true); expect((await accept(caller, back)).status).toBe(410)

    const gone = await add("Leaves Soon", [{ shop: north, role: "owner" }]), theirs = await invite(gone.caller, "owner", [north])
    expect(ok(await people(who.owner, "/people/remove", { staff: gone.id, shop: north }))).toBe(true)
    const refused = await accept(caller, theirs); expect(refused.status).toBe(410); expect(say(refused)).toContain("may not invite")
    const deleted = await add("Deleted Soon", [{ shop: north, role: "owner" }]), last = await invite(deleted.caller, "owner", [north])
    expect(ok(await who.platform.call("DELETE", `/staff/${deleted.id}`))).toBe(true); expect((await accept(caller, last)).status).toBe(410)
    expect((await caller.call("GET", "/shops")).status).toBe(403)
  })
  it("stop while the brand is suspended", async () => {
    const token = await invite(who.owner, "editor", [north]), caller = await board.signIn(board.lobby.person("Waits Long"))
    await who.platform.call("PATCH", `/brands/${brand[north]}`, { status: "suspended" })
    expect((await accept(caller, token)).status).toBe(410)
    await who.platform.call("PATCH", `/brands/${brand[north]}`, { status: "active" })
    expect((await accept(caller, token)).status).toBe(200)
  })
})

describe("removing people", () => {
  it("ends this shop's access at once, and leaves the person's other shops alone", async () => {
    const { person, id, caller } = await add("Two Shops", [{ shop: north, role: "editor" }, { shop: north, role: "orders" }, { shop: south, role: "editor" }])
    expect(ok(await people(who.owner, "/people/remove", { staff: id, shop: south }))).toBe(false)
    expect(ok(await people(who.owner, "/people/remove", { staff: id, shop: north }))).toBe(true)
    expect(await rolesOf(person)).toEqual([[south, "editor"]]); expect((await caller.call("GET", `/shops/${north}`)).status).toBeGreaterThanOrEqual(403)
    expect(ok(await people(who.owner, "/people/remove", { staff: id, shop: north }))).toBe(false)
  })
  it("keeps a last brand owner, also when two remove each other at the same moment", async () => {
    const tried = await people(southOwner, "/people/remove", { staff: number["South owner"], shop: south })
    expect(tried.status).toBe(409); expect(say(tried)).toContain("last owner")
    const second = await add("South second", [{ shop: south, role: "owner" }])
    const both = await Promise.all([people(southOwner, "/people/remove", { staff: second.id, shop: south }), people(second.caller, "/people/remove", { staff: number["South owner"], shop: south })])
    expect(both.filter(ok)).toHaveLength(1)
    expect(board.sql(`select count(*) from staff_shops where shop_id = ${south} and role = 'owner'`)).toEqual(["1"])
    await who.platform.call("PATCH", `/staff/${number["South owner"]}`, { shops: [{ shop: south, role: "owner" }] })
  })
})

describe("history", () => {
  it("says who published, took back, closed and changed staff, each brand its own", async () => {
    await who.publisher.call("PATCH", `/pages/${page[north]}`, { title: "About us", _status: "published" }); await who.publisher.call("PATCH", `/pages/${page[north]}`, { _status: "draft" })
    const mine = await lines(who.owner, north), said = mine.map((l) => `${l.who}: ${l.words}`)
    for (const line of ["North publisher: Published the shop", "North publisher: Published the page “about”", "North publisher: Took back the page “about”", "North owner: Closed the shop for now", "North owner: Opened the shop again", "North owner: Invited somebody as publisher", "North owner: Withdrew an invitation as draft editor", "North owner: Two Shops no longer works here (was draft editor and order manager)"]) expect(said).toContain(line)
    expect(mine.every((l) => l.brand === brand[north] || l.brand === null)).toBe(true)
    expect(await lines(who.owner, south)).toEqual([]); expect(await lines(who.publisher, north) ?? []).toEqual([])
  })
  it("holds nothing about a change that was refused", async () => {
    const before = (await lines(who.platform, north)).length
    expect((await who.publisher.call("PATCH", `/shops/${north}`, { content: { footer: [{ label: "Gone", to: "/pages/gone" }] }, _status: "published" })).status).toBe(400)
    expect((await lines(who.platform, north)).length).toBe(before)
  })
})

describe("taking the data along", () => {
  it("gives one shop's own data, without keys, numbers of people, or another brand's words", async () => {
    await who.platform.call("PATCH", `/shops/${north}`, { connection: { indexNowKey: "0123456789abcdef", newsletter: { list: 7, from: "news@north.test", urlEnv: "NEWSLETTER_URL", keyEnv: "NEWSLETTER_KEY" } }, _status: "published" })
    const answer = await who.owner.go(`/api/shops/${north}/export`), body = await answer.text(), file = JSON.parse(body)
    expect(answer.headers.get("content-disposition")).toMatch(/^attachment; filename="north-[\d-]+\.json"$/)
    expect(file).toMatchObject({ shop: { id: "north", name: "North Tools", closed: false }, record: { id: "north" }, draft: { id: "north" } })
    expect(file.pages.map((p: { name: string }) => p.name)).toContain("about"); expect(file.articles.length).toBeGreaterThan(0)
    expect(file.reviews[0]).toMatchObject({ stars: 4, words: "It works well for me." }); expect(file.pictures[0].address).toMatch(/\/api\/pictures\/file\/[\w-]+\.webp$/)
    expect(file.staff).toContainEqual({ name: "North owner", roles: ["owner"], until: null }); expect(file.history.length).toBeGreaterThan(5)
    for (const secret of ["NORTH_KEY", "MEDUSA_URL", "NORTH_EDGE_KEY", "NEWSLETTER", "0123456789abcdef", "tokenHash", '"proof"', '"by"', "South", "Pays late", "@example.test"]) expect(body, secret).not.toContain(secret)
    for (const [hidden] of [board.sql("select token_hash from invitations limit 1"), board.sql("select person from staff limit 1")]) expect(body).not.toContain(hidden)
  })
})

describe("in a browser", () => {
  let browser: Browser
  beforeAll(async () => { browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] }) })
  afterAll(() => browser?.close())
  it("a brand owner makes a link, and somebody new signs in with it and starts to work", async () => {
    const errors: string[] = [], signedIn = async (person: Person) => {
      const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); page.setDefaultTimeout(15_000); page.on("pageerror", (e) => errors.push(e.message)); page.on("dialog", (d) => d.accept())
      return { page, enter: async () => { board.lobby.state.person = person; await page.getByRole("link", { name: "Sign in with AccessLobby" }).click(); await page.waitForURL(`http://127.0.0.1:${LOBBY}/**`); await page.goto(board.lobby.approve(page.url())) } }
    }
    const owner = board.lobby.person("Browser Owner")
    expect((await who.platform.call("POST", "/staff", { name: "Browser Owner", person: owner.id, shops: [{ shop: north, role: "owner" }] })).status).toBe(201)
    const a = await signedIn(owner); await a.page.goto(`${ORIGIN}/admin`); await a.enter()
    await a.page.getByRole("link", { name: "People and shops" }).first().click()
    await a.page.getByRole("heading", { name: "Invite somebody" }).waitFor()
    await a.page.getByLabel("Their role").selectOption("publisher")
    await a.page.getByRole("button", { name: "Make an invitation link" }).click()
    const link = await a.page.getByLabel("Invitation link").inputValue(); expect(link).toMatch(/\/invitation#[\w-]{43}$/)
    expect(await a.page.getByText("sends no email").count()).toBe(1)
    if (process.env.PICTURES) await a.page.screenshot({ path: `${process.env.PICTURES}/people.png`, fullPage: true })

    const b = await signedIn(board.lobby.person("Browser Guest")); await b.page.goto(link)
    await b.page.getByRole("heading", { name: "Browser Owner invites you to North Tools" }).waitFor()
    expect(b.page.url()).toBe(`${ORIGIN}/invitation`) // the secret is out of the address
    await b.enter()
    await b.page.getByText("You are signed in as Browser Guest").waitFor()
    if (process.env.PICTURES) await b.page.screenshot({ path: `${process.env.PICTURES}/invitation.png`, fullPage: true })
    await b.page.getByRole("button", { name: "Accept the invitation" }).click()
    await b.page.getByRole("link", { name: "Open the dashboard" }).click()
    await b.page.getByRole("heading", { name: "Your shops" }).waitFor()
    expect(await b.page.getByRole("heading", { name: "North Tools" }).count()).toBe(1); expect(await b.page.getByText("People and shops").count()).toBe(0)

    await a.page.getByRole("link", { name: "Closing and data" }).click(); await a.page.getByRole("button", { name: "Close this shop for now" }).click()
    await a.page.getByRole("button", { name: "Open the shop again" }).waitFor(); expect((await live()).north.closed).toBe(true)
    await a.page.getByRole("button", { name: "Open the shop again" }).click(); await a.page.getByRole("button", { name: "Close this shop for now" }).waitFor()
    expect(errors).toEqual([])
  })
})

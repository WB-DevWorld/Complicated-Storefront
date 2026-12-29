// What customers ask for, sent to ERPNext by itself: one draft Material Request however many people ask, nothing about a customer, and each shop with its own login. ERPNext is a pretend one that keeps the rules of docs/CUSTOMER_REQUESTS.md in cetech_commerce_bridge.
import { createHash } from "node:crypto"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import { erpnextOf, type Line, type Need, todoFor } from "../src/want-lines"
import { KEY, ORIGIN, startDashboard } from "./start"

describe("what to send", () => {
  const need = (x: Partial<Need> = {}): Need => ({ step: "asked", title: "Drill", sku: "DR", people: 2, pieces: 5, told: 0, heard: 0, needed: null, buying: "retail", town: null, ...x })
  const line = (x: Partial<Line> = {}): Line => ({ id: 1, ref: "a", sku: "DR", asked: "Drill", town: null, quantity: 5, customers: 2, needed: null, buying: "retail", status: "on_order", fixed: false, material: null, due: null, problem: null, tried: null, ...x })
  const said = (w: Need, ...lines: Line[]) => todoFor(w, lines).map((x) => [x.do, x.line?.ref ?? null, ...(x.do === "send" ? [x.numbers.quantity, x.numbers.customers] : [])])
  it("sends a wish once, and again only when its numbers change", () => {
    expect(said(need())).toEqual([["send", null, 5, 2]]); expect(said(need(), line())).toEqual([]); expect(said(need({ pieces: 7, people: 3 }), line())).toEqual([["send", "a", 7, 3]])
    expect(said(need(), line({ status: "new" }))).toEqual([["send", "a", 5, 2]])
  })
  it("asks for no more than is missing once goods are ordered", () => {
    const ordered = line({ fixed: true })
    expect(said(need(), ordered)).toEqual([]); expect(said(need({ pieces: 8, people: 3 }), ordered)).toEqual([["send", null, 3, 1]]); expect(said(need({ pieces: 1, people: 1 }), ordered)).toEqual([])
    // Three of the five went to customers who heard already, so two are left for the four who came later.
    expect(said(need({ pieces: 4, people: 4, told: 3 }), ordered)).toEqual([["send", null, 2, 2]])
    expect(said(need({ pieces: 4, people: 4, told: 9 }))).toEqual([["send", null, 4, 4]])
    expect(said(need({ pieces: 4, people: 4, told: 3, heard: 1 }), line({ fixed: true, quantity: 5, customers: 4 }))).toEqual([["send", null, 2, 1]])
    // Nobody new, but one of them wants more.
    expect(said(need({ pieces: 6 }), ordered)).toEqual([["send", null, 1, 1]])
    // ERPNext's staff closed it: it isn't sent again behind their back.
    expect(said(need(), line({ status: "closed" }))).toEqual([]); expect(said(need(), line({ status: "closed", quantity: 0 }))).toEqual([["send", null, 5, 2]])
  })
  it("takes back what nobody wants, and says that customers were told only when they were", () => {
    expect(said(need({ people: 0, pieces: 0 }), line())).toEqual([["back", "a"]]); expect(said(need({ step: "declined" }), line())).toEqual([["back", "a"]]); expect(said(need({ step: "declined" }), line({ fixed: true, status: "arrived" }))).toEqual([])
    const over = need({ step: "here", people: 0, pieces: 0, told: 5 })
    expect(said(over, line({ status: "arrived", fixed: true }))).toEqual([["tell", "a"]]); expect(said(over, line({ status: "in_stock" }))).toEqual([["tell", "a"]]); expect(said(over, line({ fixed: true, status: "waiting" }))).toEqual([])
    // Some of the ordered pieces came broken, and there were enough for everybody.
    expect(said(over, line({ fixed: true }))).toEqual([["tell", "a"]]); expect(said(over, line())).toEqual([["back", "a"]]); expect(said({ ...over, people: 1 }, line({ fixed: true }))).toEqual([])
    expect(said({ ...over, people: 1 }, line({ status: "arrived", fixed: true }))).toEqual([])
  })
  it("makes one line of two for the same thing, and another line for other goods", () => {
    expect(said(need(), line(), line({ id: 2, ref: "b" }))).toEqual([["back", "b"]])
    expect(said(need({ sku: "OTHER" }), line())).toEqual([["back", "a"], ["send", null, 5, 2]]); expect(said(need({ sku: "OTHER" }), line({ fixed: true }))).toEqual([["send", null, 5, 2]])
    // Described in words first. Staff wrote the item number here before ERPNext knew it, or after.
    expect(said(need(), line({ sku: null, status: "waiting" }))).toEqual([["back", "a"], ["send", null, 5, 2]]); expect(said(need(), line({ sku: null }))).toEqual([])
  })
  it("a login travels only over a safe way, and only for its own shop", () => {
    const at = (ERPNEXT_URL: string, shop = "north") => { Object.assign(process.env, { ERPNEXT_URL, ERPNEXT_LOGINS: "north=k:s  south=k2:s2 bad=nothing" }); try { return erpnextOf(shop) } finally { delete process.env.ERPNEXT_URL; delete process.env.ERPNEXT_LOGINS } }
    expect(at("https://erp.test/")).toEqual({ url: "https://erp.test", login: "k:s" }); expect(at("https://erp.test", "south")!.login).toBe("k2:s2")
    for (const [url, shop] of [["http://erp.test", "north"], ["http://localhost.erp.test", "north"], ["nonsense", "north"], ["https://erp.test", "bad"], ["https://erp.test", "nort"], ["https://erp.test", "other"]] as const) expect(at(url, shop), `${url} ${shop}`).toBeNull()
    expect(erpnextOf("north")).toBeNull()
  })
})

type Doc = { shop: string; sku?: string; asked_for?: string; quantity: number; customers: number; needed_by: string; buying_as: string[]; town?: string; missing: string; status: string; ordered: boolean; some?: boolean }
const LOGINS: Record<string, string> = { "token north-key:north-secret": "north", "token south-key:south-secret": "south" }
const erp = { docs: new Map<string, Doc>(), sent: [] as string[], mode: "" as "" | "off" | "refuse" | "lose" }
let server: Server, board: Awaited<ReturnType<typeof startDashboard>>, platform: Awaited<ReturnType<typeof board.signIn>>, north: number, south: number
const pretend = () => createServer((req, res) => {
  let raw = ""; req.on("data", (x) => (raw += x)); req.on("end", () => {
    const url = new URL(req.url!, "http://erp"), what = url.pathname.split(".").at(-1), shop = LOGINS[req.headers.authorization ?? ""], say = (status: number, message: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(status === 417 ? { exc_type: "ValidationError", _server_messages: JSON.stringify([JSON.stringify({ message: `<b>${message}</b>` })]) } : { message })) }
    if (!shop || erp.mode === "off") return say(403, "no")
    const own = (ref: string) => { const d = erp.docs.get(ref); return d?.shop === shop ? d : undefined }
    if (what === "statuses") return say(200, Object.fromEntries((JSON.parse(url.searchParams.get("request_ids")!) as string[]).flatMap((ref) => { const d = own(ref); return d ? [[ref, { status: d.status, ...(d.status === "on_order" ? { material_request: `MAT-MR-${shop}`, expected_by: "2027-03-01" } : {}) }]] : [] })))
    erp.sent.push(`${what} ${raw}`)
    const { request_id: ref, ...x } = JSON.parse(raw), d = own(ref)
    if (what === "told") { if (!d) return say(404, "none"); if (!["in_stock", "arrived"].includes(d.status) && !(d.status === "on_order" && d.ordered && d.some)) return say(417, "The goods are not here"); d.status = "told"; return say(200, { status: "told" }) }
    if (erp.mode === "refuse") return say(417, "The Store Connection names no Company")
    const why = d && (["told", "closed"].includes(d.status) ? "finished" : d.ordered || d.status === "arrived" ? "ordered" : undefined)
    if (x.quantity === 0) { if (!d) return say(417, "never sent"); if (!why) Object.assign(d, { status: "closed" }); return say(200, { received: true, changed: !why, ...(why ? { why } : {}) }) }
    if (d) { if (d.sku !== x.sku) return say(417, "another product"); if (["quantity", "customers", "needed_by"].every((k) => d[k as "quantity"] === x[k])) return say(200, { received: true }); if (!why) Object.assign(d, x); return say(200, { received: true, changed: !why, ...(why ? { why } : {}) }) }
    erp.docs.set(ref, { ...x, shop, status: x.sku ? "on_order" : "waiting", ordered: false })
    if (erp.mode === "lose") { erp.mode = ""; return req.socket.destroy() }
    say(200, { received: true, reference: "ASK-1" })
  })
})
const until = async <T>(what: string, look: () => T | Promise<T>): Promise<NonNullable<T>> => { for (let i = 0; i < 100; i++) { const x = await look(); if (x) return x as NonNullable<T>; await new Promise((r) => setTimeout(r, 150)) } throw new Error(`Never came: ${what}`) }
/** Long enough for two rounds. */
const rounds = () => new Promise((r) => setTimeout(r, 2500))
const shopSays = async (body: object) => { const a = await fetch(`${ORIGIN}/requests`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify(body) }), said = await a.json().catch(() => null); expect(a.status, JSON.stringify(said)).toBe(200); return said }
const ask = async (who: string, name: string, wanted: object = {}, shop = "north") => (await shopSays({ do: "new", shop, same: createHash("sha256").update(who + name + shop + JSON.stringify(wanted)).digest("base64url"), kind: "wanted", topic: "product", name: `${who} Secret`, email: `${who}@example.test`, words: "My private words", lang: "en", country: "gh", wanted: { missing: "back", title: name, handle: name, product: `prod_${name}`, variant: `variant_${name}`, code: name, sku: `${name}-WEB`, quantity: 1, buyer: "retail", quiet: true, ...wanted } })).talk.ref as string
const wish = async (title: string, shop = north) => { const all = (await Promise.all(["open", "over"].map(async (view) => (await platform.call("GET", `/shops/${shop}/wants?view=${view}`)).body.list))).flat() as { id: number; title: string }[], w = all.find((x) => x.title === title); return w && (await platform.call("GET", `/shops/${shop}/wants/${w.id}`)).body }
const docs = (name: string) => [...erp.docs.values()].filter((d) => d.asked_for === name), act = async (id: number, body: object) => { const a = await platform.call("POST", `/shops/${north}/wants/${id}`, body); expect(a.status, JSON.stringify(a.body)).toBe(200) }

describe("with ERPNext", () => {
  beforeAll(async () => {
    server = pretend(); await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
    board = await startDashboard({ ERPNEXT_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, ERPNEXT_LOGINS: "north=north-key:north-secret", ERPNEXT_SECONDS: "1" }); platform = await board.signIn(board.owner)
    const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs, id = (key: string) => shops.find((s: { key: string }) => s.key === key).id; north = id("north"); south = id("south")
    for (const s of [north, south]) expect((await platform.call("PATCH", `/shops/${s}`, { selling: { ratesUrl: null }, support: { on: true, list: true, wanted: true }, _status: "published" })).status).toBe(200)
  }, 60_000)
  afterAll(async () => { await board?.stop(); server?.close() })
  beforeEach(() => { erp.mode = "" })

  it("three customers are one line, without a name, and the Material Request's number comes back", async () => {
    await Promise.all([ask("ama", "saw", { place: "Kumasi", by: "2099-02-01" }), ask("esi", "saw", { quantity: 3 }), ask("yao", "saw", { quantity: 20, buyer: "wholesale", by: "2099-01-15" })])
    const w = await until("the number", async () => { const x = await wish("saw"); return x?.material && x.lines[0].quantity === 24 && x })
    expect(w).toMatchObject({ material: "MAT-MR-north", step: "buying", lines: [{ quantity: 24, customers: 3, status: "on_order", due: "2027-03-01", problem: null }] })
    // By Medusa's own code: "saw" is another product's number in ERPNext.
    expect(docs("saw")).toMatchObject([{ sku: "saw-WEB", missing: "sold_out", quantity: 24, customers: 3, needed_by: "2099-01-15" }]); expect(docs("saw")[0]!.buying_as.toSorted()).toEqual(["business", "retail"])
    expect(erp.sent.join()).not.toMatch(/Secret|example\.test|private/)
    // The day of the Material Request is no promise, so customers don't get it.
    expect(w.expected).toBeNull()
    const quiet = erp.sent.length; await rounds(); expect(erp.sent).toHaveLength(quiet)
    const page = await (await platform.go(`/admin/wants?shop=north&want=${w.id}`)).text(); expect(page).toContain("On a Material Request"); expect(page).toContain("make another one by hand")
    await expect.poll(async () => (await platform.call("GET", `/history?limit=50&depth=0&where[shop][equals]=${north}`)).body.docs.some((l: { who: string; words: string }) => l.who === "The server" && l.words.includes("Material Request MAT-MR-north")), { timeout: 10_000 }).toBe(true)
  })
  it("the ordinary way in is closed to everybody, and another shop's owner learns nothing", async () => {
    const person = board.lobby.person("South Owner"); expect((await platform.call("POST", "/staff", { name: "South Owner", person: person.id, shops: [{ shop: south, role: "owner" }] })).status).toBe(201)
    const stranger = await board.signIn(person), { id } = await wish("saw")
    for (const c of [platform, stranger]) for (const [method, body] of [["GET"], ["POST", { shop: south, ref: "x", asked: "x", quantity: 1, customers: 1 }], ["PATCH", { quantity: 1 }], ["DELETE"]] as const) expect((await c.call(method, `/want-lines${method === "GET" || method === "POST" ? "" : "/1"}`, body)).status, method).toBe(403)
    expect((await stranger.call("GET", `/shops/${north}/wants/${id}`)).status).toBe(403); expect(await (await stranger.go(`/admin/wants?shop=north&want=${id}`)).text()).not.toContain("MAT-MR-north")
  })
  it("a shop without a login sends nothing", async () => {
    await ask("efe", "southern", {}, "south"); await rounds(); expect(docs("southern")).toEqual([])
    expect(await (await platform.go(`/admin/wants?shop=south&want=${(await wish("southern", south)).id}`)).text()).toContain("make a Material Request there")
  })
  it("never hears of what an outside business sells, and what it heard before is taken back", async () => {
    // By what the shop says of the product, and by our id alone for what was asked before the shop said it.
    await ask("ama", "clay-pot", { outside: true, sku: "POT-1", code: "POT-1" }); await ask("ama", "old-pot", { sku: "ver_5f40f03e-10e9-42af-bc2a-09993f1a76cd", code: undefined })
    await ask("ama", "Pot in red", { missing: "version", outside: true, handle: "clay-pot", product: "prod_clay-pot", variant: undefined, code: undefined, sku: undefined })
    // ERPNext had it, and then the shop says whose it is.
    await ask("ama", "kettle"); await until("the line", async () => (await wish("kettle"))?.material); await ask("esi", "kettle", { outside: true }); await until("the end", () => docs("kettle")[0]!.status === "closed")
    await ask("ama", "own-pot"); await until("our own", () => docs("own-pot").length); await rounds()
    for (const name of ["clay-pot", "old-pot", "Pot in red"]) expect(docs(name), name).toEqual([]); expect(docs("kettle")).toHaveLength(1); expect(erp.sent.join()).not.toMatch(/ver_|clay-pot|POT-1|in red/)
    const pot = await wish("clay-pot"), own = await wish("own-pot"), red = await wish("Pot in red")
    const page = await (await platform.go(`/admin/wants?shop=north&want=${pot.id}`)).text(); expect(page).toContain("Ask the business that sells this"); expect(page).not.toContain("make a Material Request there")
    // The file is made for ERPNext too, and staff's list of work names what nobody else will do.
    const file = await (await platform.go(`/api/shops/${north}/wants.csv`)).text(); expect(file).toContain("own-pot"); expect(file).not.toMatch(/clay-pot|old-pot|in red/)
    const work = await (await platform.go("/admin")).text(); expect(work).toContain("clay-pot"); expect(work).not.toContain("own-pot")
    // Two businesses never buy one line, and a customer's words that are put together with it stay with it.
    expect((await platform.call("POST", `/shops/${north}/wants/${own.id}`, { do: "join", into: pot.id })).status).toBe(409); expect((await platform.call("POST", `/shops/${north}/wants/${own.id}`, { do: "join", into: red.id })).status).toBe(409)
    await ask("yao", "Crimson pot", { missing: "new", handle: undefined, product: undefined, variant: undefined, code: undefined, sku: undefined }); await until("the words", () => docs("Crimson pot").length)
    await act(red.id, { do: "join", into: (await wish("Crimson pot")).id }); await until("the words are taken back", () => docs("Crimson pot")[0]!.status === "closed")
  })
  it("an answer that gets lost makes no second line", async () => {
    erp.mode = "lose"; await ask("ama", "lost"); await until("the line", async () => (await wish("lost"))?.lines[0]?.status === "on_order"); expect(docs("lost")).toHaveLength(1)
  })
  it("whoever asks after the goods were ordered gets a line of their own, and all of it ends when they were told", async () => {
    await ask("ama", "pump", { quantity: 2 }); await until("the line", async () => (await wish("pump"))?.material)
    docs("pump")[0]!.ordered = true; await ask("esi", "pump", { quantity: 4 })
    await until("the second line", () => docs("pump").length === 2); await rounds(); expect(docs("pump").map((d) => [d.quantity, d.customers])).toEqual([[2, 1], [4, 1]])
    for (const d of docs("pump")) d.status = "arrived"
    const { id } = await until("the arrival", async () => { const x = await wish("pump"); return x.lines.every((l: { status: string }) => l.status === "arrived") && x }); expect(docs("pump").map((d) => d.status)).toEqual(["arrived", "arrived"])
    await shopSays({ do: "back", shop: "north", want: id, country: "gh", words: { en: "Back.", fr: "Là." } })
    await until("told", () => docs("pump").every((d) => d.status === "told")); expect((await wish("pump")).material).toBe("MAT-MR-north")
  })
  it("is finished when some of the pieces came broken and everybody was told", async () => {
    await ask("ama", "glove"); const { id } = await until("the line", async () => { const x = await wish("glove"); return x?.material && x })
    docs("glove")[0]!.ordered = true; await shopSays({ do: "back", shop: "north", want: id, country: "gh", words: { en: "Back.", fr: "Là." } })
    // The shop got them another way. ERPNext says no, and staff read what to do.
    await until("the refusal", async () => (await wish("glove")).lines[0].problem); expect(await (await platform.go(`/admin/wants?shop=north&want=${id}`)).text()).toContain("ERPNext still counts pieces for them")
    await ask("ama", "mitten"); const w = await until("the line", async () => { const x = await wish("mitten"); return x?.material && x }); Object.assign(docs("mitten")[0]!, { ordered: true, some: true })
    await shopSays({ do: "back", shop: "north", want: w.id, country: "gh", words: { en: "Back.", fr: "Là." } }); await until("told", async () => (await wish("mitten")).lines[0].status === "told"); expect(docs("mitten")[0]!.status).toBe("told")
  })
  it("is taken back when nobody needs it any more", async () => {
    const ref = await ask("ama", "vice"); await until("the line", async () => (await wish("vice"))?.material)
    await shopSays({ do: "leave", shop: "north", ref }); await until("the end", () => docs("vice")[0]!.status === "closed")
    await ask("esi", "vice"); await until("a new line", () => docs("vice").length === 2); await until("its number", async () => (await wish("vice")).material)
  })
  it("something new goes in words, two names become one line, and the item number makes it exact", async () => {
    const fresh = { missing: "new", handle: undefined, product: undefined, variant: undefined, code: undefined, sku: undefined }
    await ask("ama", "Mixer", fresh); await ask("esi", "Concrete mixer", { ...fresh, quantity: 2 }); await until("both", () => docs("Mixer").length && docs("Concrete mixer").length)
    const a = await wish("Mixer"), b = await wish("Concrete mixer"); await rounds(); await act(b.id, { do: "join", into: a.id })
    await until("one line", () => docs("Concrete mixer")[0]!.status === "closed" && docs("Mixer")[0]!.quantity === 3); expect(docs("Mixer")[0]).toMatchObject({ missing: "unknown", customers: 2 }); expect(docs("Mixer")[0]!.sku).toBeUndefined()
    await act(a.id, { do: "set", step: "asked", code: "MIX-1" }); await until("the exact line", () => docs("Mixer").some((d) => d.sku === "MIX-1" && d.quantity === 3)); expect(docs("Mixer")[0]!.status).toBe("closed")
  })
  it("leaves alone what staff buy by hand", async () => {
    erp.mode = "off"; await ask("ama", "ladder"); await act((await wish("ladder")).id, { do: "set", step: "buying", material: "MAT-MR-HAND" }); erp.mode = ""; await rounds()
    expect((await wish("ladder")).material).toBe("MAT-MR-HAND"); expect(docs("ladder")).toEqual([])
  })
  it("shows staff why ERPNext refuses, and goes on with the others", async () => {
    erp.mode = "refuse"; await ask("ama", "hoist"); const w = await until("the reason", async () => { const x = await wish("hoist"); return x?.lines[0]?.problem && x }); expect(w.lines[0].problem).toBe("The Store Connection names no Company")
    expect(await (await platform.go(`/admin/wants?shop=north&want=${w.id}`)).text()).toContain("The Store Connection names no Company")
    erp.mode = ""; await ask("ama", "wrench"); await until("the next one", async () => (await wish("wrench"))?.material); expect(docs("hoist")).toEqual([])
  })
})

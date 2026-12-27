// What customers ask for that a shop doesn't have, with two shops side by side: the same wish is one line, everybody is told once, and nobody else learns of it.
import { createHash } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { mailsSchema, toldSchema } from "../../src/settings/support"
import { KEY, ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, helper: Caller, buyer: Caller, stranger: Caller, packer: Caller, north: number, south: number
const print = (x: string) => createHash("sha256").update(x).digest("base64url")
const shopSays = async (body: object) => { const a = await fetch(`${ORIGIN}/requests`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify(body) }); return { status: a.status, body: await a.json().catch(() => null) } }
const waiting = async () => mailsSchema.parse(await (await fetch(`${ORIGIN}/requests`, { headers: { authorization: `Bearer ${KEY}` } })).json())
const drill = { missing: "back", title: "Drill, 18V", handle: "drill", product: "prod_drill", variant: "variant_drill", code: "DR-18", quantity: 1, buyer: "retail", quiet: true }
const ask = async (who: string, wanted: object = {}, more: object = {}) => {
  const a = await shopSays({ do: "new", shop: "north", same: print(who + JSON.stringify([wanted, more])), kind: "wanted", topic: "product", name: `${who} Secret`, email: `${who}@example.test`, words: "Tell me when it is back: Drill, 18V", lang: "en", country: "gh", product: { handle: "drill", title: "Drill, 18V" }, wanted: { ...drill, ...wanted }, ...more })
  expect(a.status, JSON.stringify(a.body)).toBe(200); return { ...toldSchema.parse(a.body), ref: toldSchema.parse(a.body).talk!.ref }
}
const look = async (ref: string, shop = "north") => toldSchema.parse((await shopSays({ do: "look", shop, ref })).body).talk
const wants = async (c: Caller, shop = north, view = "open") => (await c.call("GET", `/shops/${shop}/wants?view=${view}`)).body.list as { id: number; title: string; people: number; pieces: number; needed: string | null; step: string; material: string | null; code: string | null }[]
const read = async (c: Caller, id: number, shop = north) => c.call("GET", `/shops/${shop}/wants/${id}`)
const act = (c: Caller, id: number, body: object, shop = north) => c.call("POST", `/shops/${shop}/wants/${id}`, body)
const write = (c: Caller, body: object, shop = north) => c.call("POST", `/shops/${shop}/wants`, { title: "Cement mixer", quantity: 2, channel: "phone", name: "Kojo Secret", phone: "020 000 0009", ...body })
const back = (want: number, country = "gh", shop = "north") => shopSays({ do: "back", shop, want, country, words: { en: "It is back.", fr: "Il est de retour." } })
const html = async (c: Caller, path: string) => { const a = await c.go(path); return (await a.text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "") }
const lines = async (shop: number) => (await platform.call("GET", `/history?limit=500&depth=0&where[shop][equals]=${shop}`)).body.docs.map((l: { who: string; words: string }) => `${l.who}: ${l.words}`).join("\n") as string

beforeAll(async () => {
  board = await startDashboard(); platform = await board.signIn(board.owner)
  const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs
  north = shops.find((s: { key: string }) => s.key === "north").id; south = shops.find((s: { key: string }) => s.key === "south").id
  for (const s of [north, south]) { const a = await platform.call("PATCH", `/shops/${s}`, { selling: { ratesUrl: null }, support: { on: true, list: true, wanted: true }, _status: "published" }); expect(a.status, JSON.stringify(a.body)).toBe(200) }
  const add = async (name: string, shop: number, role: string) => { const person = board.lobby.person(name), made = await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role }] }); expect(made.status).toBe(201); return board.signIn(person) }
  helper = await add("Kofi Helper", north, "support"); buyer = await add("Adjoa Buyer", north, "products"); packer = await add("Yaw Packer", north, "fulfilment"); stranger = await add("South Owner", south, "owner")
})
afterAll(() => board?.stop())

describe("what customers ask for", () => {
  it("is one line however many people ask, at the same moment too, and each shop has its own", async () => {
    const all = await Promise.all([ask("ama"), ask("esi", { quantity: 3, by: "2027-02-01" }), ask("yao", { quantity: 20, buyer: "wholesale", by: "2027-01-15" })])
    expect(all.filter((x) => x.yes)).toHaveLength(1)
    await ask("ama", { quantity: 2 }) // The same person again counts once, with the larger number.
    expect(await wants(buyer)).toMatchObject([{ title: "Drill, 18V", people: 3, pieces: 25, needed: "2027-01-15", step: "asked", code: "DR-18" }])
    expect(await wants(stranger, south)).toEqual([])
    await ask("efe", {}, { shop: "south" }); expect(await wants(stranger, south)).toMatchObject([{ people: 1, pieces: 1 }]); expect((await wants(buyer))[0]!.people).toBe(3)
    // Whoever only waits needs no answer. Something else they wrote does.
    expect((await helper.call("GET", `/shops/${north}/requests`)).body.list).toEqual([])
    const asked = await ask("abena", { missing: "version", title: "Drill: 24V", variant: undefined, code: undefined, quiet: undefined }, { words: "24V" })
    expect((await helper.call("GET", `/shops/${north}/requests`)).body.list).toMatchObject([{ ref: asked.ref }]); expect(await wants(buyer)).toHaveLength(2)
  })
  it("shows whoever buys what and how many, and never who", async () => {
    const [w] = await wants(buyer), one = await read(buyer, w!.id), page = await html(buyer, `/admin/wants?shop=north&want=${w!.id}`), sheet = await (await buyer.go(`/api/shops/${north}/wants.csv`)).text()
    expect(one.body).toMatchObject({ people: 3, pieces: 25, may: true, answers: false }); expect(page).toContain("3 customers, 25 pieces"); expect(page).toContain("Material Request"); expect(sheet).toMatch(/"DR-18","Drill, 18V",25,"2027-01-15",3,"back"/)
    for (const x of [JSON.stringify(one.body), page, sheet, await html(buyer, "/admin/wants")]) expect(x).not.toMatch(/Secret|example\.test/)
    expect((await buyer.call("GET", `/shops/${north}/requests/${one.body.list[0].ref}`)).status).toBe(403)
    expect(await html(buyer, "/admin")).toContain("2 products you don&#x27;t have")
  })
  it("another shop, and staff without the permission, learn and change nothing", async () => {
    const [w] = await wants(buyer), before = JSON.stringify((await read(buyer, w!.id)).body)
    for (const c of [stranger, packer]) {
      expect((await read(c, w!.id)).status).toBe(403); expect((await c.call("GET", `/shops/${north}/wants`)).status).toBe(403); expect((await c.go(`/api/shops/${north}/wants.csv`)).status).toBe(403); expect((await write(c, {})).status).toBe(403)
      for (const body of [{ do: "set", step: "declined" }, { do: "tell", words: "x", seen: 999_999 }, { do: "join", into: w!.id }, { do: "split", ref: "x" }]) expect((await act(c, w!.id, body)).status).toBe(403)
      expect(await html(c, `/admin/wants?shop=north&want=${w!.id}`)).not.toMatch(/DR-18/)
    }
    expect((await read(stranger, w!.id, south)).status).toBe(404); expect((await act(stranger, w!.id, { do: "set", step: "declined" }, south)).status).toBe(404); expect((await write(stranger, { into: w!.id }, south)).status).toBe(404)
    await back(w!.id, "gh", "south")
    expect((await platform.call("GET", "/wants")).status).toBe(403); expect((await fetch(`${ORIGIN}/api/shops/${north}/wants`)).status).toBe(401)
    // Buying and writing to customers are two permissions.
    expect((await act(helper, w!.id, { do: "set", step: "buying" })).status).toBe(403); expect((await act(buyer, w!.id, { do: "tell", words: "x", seen: 999_999 })).status).toBe(403)
    expect(JSON.stringify((await read(buyer, w!.id)).body)).toBe(before)
  })
  it("the customer sees how far it is, and never the numbers", async () => {
    const [w] = await wants(buyer), { ref } = (await read(buyer, w!.id)).body.list.find((r: { quantity: number }) => r.quantity === 1) // They asked at the same moment, so any of them can be first.
    expect((await act(buyer, w!.id, { do: "set", step: "buying", material: "MAT-MR-2026-00007", expected: "2027-01-20", code: "DR-18" })).status).toBe(200)
    expect((await look(ref))!.wanted).toEqual({ missing: "back", quantity: 1, step: "buying", expected: "2027-01-20", left: false }); expect(JSON.stringify(await look(ref))).not.toMatch(/MAT-MR|DR-18/)
    for (const bad of [{ step: "gone" }, { step: "buying", expected: "2027-02-31" }]) expect((await act(buyer, w!.id, { do: "set", ...bad })).status).toBe(400)
    // The next customer joins what is being bought already.
    expect((await ask("late")).yes).toBe(false); expect(await wants(buyer)).toHaveLength(2)
    expect(await lines(north)).toContain("Adjoa Buyer: Asked for: “Drill, 18V” now has “We are buying it”, Material Request MAT-MR-2026-00007, expected 2027-01-20")
  })
  it("staff write down what they hear elsewhere, into the same list", async () => {
    expect((await write(helper, {})).status).toBe(200); expect((await write(buyer, {})).status).toBe(403)
    for (const bad of [{ quantity: 0 }, { phone: "", email: "" }, { email: "nobody" }, { title: "" }, { channel: "web" }, { name: "" }, { country: "fr" }]) expect((await write(helper, bad)).status, JSON.stringify(bad)).toBe(400)
    const mixer = (await wants(buyer)).find((x) => x.title === "Cement mixer")!; expect(mixer).toMatchObject({ people: 1, pieces: 2 })
    expect((await write(helper, { into: mixer.id, title: undefined, name: "Another", email: "another@example.test", phone: "", quantity: 1, channel: "store" })).status).toBe(200)
    // The same number typed in another way is the same person.
    expect((await write(helper, { into: mixer.id, title: undefined, phone: "020-0000009", quantity: 5 })).status).toBe(200)
    expect((await read(buyer, mixer.id)).body).toMatchObject({ people: 2, pieces: 6, list: [{ channel: "phone", email: false }, { channel: "store", email: true }, {}] })
  })
  it("two names for one thing are put together, and a mistake is taken out again", async () => {
    await write(helper, { title: "Concrete mixer", name: "Third", phone: "0200000003" })
    const list = await wants(buyer), a = list.find((x) => x.title === "Concrete mixer")!, b = list.find((x) => x.title === "Cement mixer")!, d = list.find((x) => x.title === "Drill, 18V")!
    await act(buyer, a.id, { do: "set", step: "asked", material: "MAT-MR-A" }); await act(buyer, b.id, { do: "set", step: "asked", material: "MAT-MR-B" })
    // Two orders to a supplier for one thing: staff have to see that, and nothing changes.
    expect((await act(buyer, a.id, { do: "join", into: b.id })).status).toBe(409); expect(await wants(buyer)).toHaveLength(list.length)
    await act(buyer, b.id, { do: "set", step: "asked", material: "" }); expect((await act(buyer, a.id, { do: "join", into: b.id })).status).toBe(200)
    const now = (await read(buyer, b.id)).body; expect(now).toMatchObject({ people: 3, material: "MAT-MR-A" }); expect((await read(buyer, a.id)).status).toBe(404)
    expect((await act(buyer, b.id, { do: "split", ref: now.list.at(-1).ref })).status).toBe(200); expect((await read(buyer, b.id)).body.people).toBe(2)
    expect((await act(buyer, b.id, { do: "join", into: b.id })).status).toBe(400); expect((await act(buyer, b.id, { do: "join", into: d.id })).status).toBe(409)
  })
})

describe("when it is back", () => {
  it("each hears it once, whoever gave only a number is called, and who left hears nothing", async () => {
    const lamp = { title: "Lamp", handle: "lamp", product: "prod_lamp", variant: "variant_lamp", code: "LA-1" }
    const [one, two, left, phone, fr, us] = [await ask("one", lamp), await ask("two", lamp), await ask("left", lamp), await ask("phone", lamp, { email: undefined, phone: "+233 20 000 0011" }), await ask("fr", lamp, { lang: "fr" }), await ask("us", lamp, { country: "us" })]
    await ask("one", { ...lamp, quantity: 9 }); await shopSays({ do: "leave", shop: "north", ref: left.ref }); expect((await look(left.ref))!).toMatchObject({ state: "closed", wanted: { left: true } })
    const w = (await wants(buyer)).find((x) => x.title === "Lamp")!, sought = (await waiting()).awaited.filter((a) => a.want === w.id)
    expect(sought.map((a) => a.country).sort()).toEqual(["gh", "us"]); expect(sought[0]).toMatchObject({ shop: "north", variant: "variant_lamp", code: "LA-1" })
    await Promise.all([back(w.id), back(w.id), back(w.id)])
    const mails = (await waiting()).mails.filter((m) => /back|retour/.test(m.words)); expect(mails.map((m) => [m.to, m.words]).sort()).toEqual([["fr@example.test", "Il est de retour."], ["one@example.test", "It is back."], ["two@example.test", "It is back."]])
    expect((await look(left.ref))!.list).toHaveLength(1); expect((await look(us.ref))!.list).toHaveLength(1); expect((await look(fr.ref))!.list.at(-1)!.words).toBe("Il est de retour.")
    const call = (await helper.call("GET", `/shops/${north}/requests`)).body.list.map((r: { ref: string }) => r.ref); expect(call).toContain(phone.ref); expect(call).not.toContain(two.ref)
    expect((await helper.call("GET", `/shops/${north}/requests/${phone.ref}`)).body.list.at(-1).words).toContain("call or write to them"); expect((await look(one.ref))!.state).toBe("answered")
    // The other country still waits. Once it is there too, this is over, and the next customer begins a new one.
    expect((await read(buyer, w.id)).body.step).toBe("asked"); await back(w.id, "us"); expect((await read(buyer, w.id)).body.step).toBe("here"); expect((await waiting()).awaited.filter((a) => a.want === w.id)).toEqual([])
    expect((await ask("next", lamp)).yes).toBe(true); expect((await wants(buyer)).find((x) => x.title === "Lamp")!.id).not.toBe(w.id)
    expect((await act(buyer, w.id, { do: "set", step: "asked" })).status).toBe(200) // Two open lines for one lamp are allowed, and nothing breaks.
  })
  it("staff write to everybody at once, without answering what came in meanwhile", async () => {
    const pump = { title: "Pump", handle: "pump", product: "prod_pump", variant: "variant_pump", code: "PU-1" }, a = await ask("pa", pump), b = await ask("pb", pump), w = (await wants(helper)).find((x) => x.title === "Pump")!, { seen } = (await read(helper, w.id)).body
    await shopSays({ do: "write", shop: "north", ref: b.ref, same: print("hose"), words: "And a hose?" })
    await act(buyer, w.id, { do: "set", step: "declined" }); expect((await act(helper, w.id, { do: "tell", words: "We can't get this pump.", seen })).status).toBe(200)
    expect((await look(a.ref))!).toMatchObject({ state: "answered", wanted: { step: "declined" } }); expect((await look(b.ref))!.state).toBe("waiting")
    expect((await waiting()).mails.filter((m) => m.words.includes("pump")).map((m) => m.to).sort()).toEqual(["pa@example.test", "pb@example.test"])
    expect((await act(helper, w.id, { do: "tell", words: "Again", seen })).status).toBe(409); expect((await waiting()).awaited.filter((x) => x.want === w.id)).toEqual([])
    expect((await wants(buyer, north, "over")).map((x) => x.title)).toContain("Pump")
  })
  it("the history names nobody, the shop's own copy has it, and a shop that doesn't take such requests gets none", async () => {
    expect(await lines(north)).not.toMatch(/Secret|example\.test/); expect(await lines(north)).toContain("Kofi Helper: Wrote to everybody who asked for “Pump” (2)")
    expect((await platform.call("GET", `/shops/${north}/export`)).body.askedFor.map((x: { title: string }) => x.title)).toContain("Pump"); expect(JSON.stringify((await stranger.call("GET", `/shops/${south}/export`)).body.askedFor)).not.toContain("Pump")
    await platform.call("PATCH", `/shops/${south}`, { support: { wanted: false }, _status: "published" }); expect((await write(stranger, {}, south)).status).toBe(409)
    expect((await shopSays({ do: "new", shop: "south", same: print("off"), kind: "wanted", topic: "product", name: "A", email: "a@example.test", words: "x", lang: "en", country: "gh", wanted: drill })).status).toBe(404)
  })
})

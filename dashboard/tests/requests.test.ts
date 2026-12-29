// What customers ask, with two shops side by side: from the shop's server into the list, answered by staff, and never seen by the other shop.
import { createHash } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { mailsSchema, toldSchema } from "../../src/settings/support"
import { KEY, ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, helper: Caller, owner: Caller, stranger: Caller, packer: Caller, north: number, south: number, helperId: number, packerId: number
const print = (x: string) => createHash("sha256").update(x).digest("base64url")
const shopSays = async (body: object, key = KEY) => { const a = await fetch(`${ORIGIN}/requests`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(body) }); return { status: a.status, body: await a.json().catch(() => null) } }
const mails = async () => mailsSchema.parse(await (await fetch(`${ORIGIN}/requests`, { headers: { authorization: `Bearer ${KEY}` } })).json()).mails
const fresh = (words: string, more: object = {}) => ({ do: "new", shop: "north", same: print(words), kind: "question", topic: "product", name: "Ama Secret", email: "Ama@Example.test", words, lang: "fr", country: "gh", ...more })
const ask = async (words: string, more: object = {}) => { const a = await shopSays(fresh(words, more)); expect(a.status, JSON.stringify(a.body)).toBe(200); return toldSchema.parse(a.body).talk! }
const look = async (ref: string, shop = "north") => toldSchema.parse((await shopSays({ do: "look", shop, ref })).body).talk
const act = (c: Caller, ref: string, body: object, shop = north) => c.call("POST", `/shops/${shop}/requests/${ref}`, body)
const read = async (c: Caller, ref: string, shop = north) => c.call("GET", `/shops/${shop}/requests/${ref}`)
const answer = async (c: Caller, ref: string, words: string, more: object = {}) => act(c, ref, { do: "answer", words, seen: (await read(c, ref)).body.list.at(-1).id, ...more })
const list = async (c: Caller, view = "waiting", shop = north) => (await c.call("GET", `/shops/${shop}/requests?view=${view}`)).body.list as { ref: string; urgent: boolean; who: string | null }[]
const lines = async (shop: number) => (await platform.call("GET", `/history?limit=500&depth=0&where[shop][equals]=${shop}`)).body.docs.map((l: { who: string; words: string }) => `${l.who}: ${l.words}`) as string[]
const html = async (c: Caller, path: string) => { const a = await c.go(path); return { status: a.status, text: (await a.text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "") } }

beforeAll(async () => {
  board = await startDashboard(); platform = await board.signIn(board.owner)
  const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs
  north = shops.find((s: { key: string }) => s.key === "north").id; south = shops.find((s: { key: string }) => s.key === "south").id
  for (const s of [north, south]) { const a = await platform.call("PATCH", `/shops/${s}`, { selling: { ratesUrl: null }, support: { on: true, answerHours: 24, list: true }, _status: "published" }); expect(a.status, JSON.stringify(a.body)).toBe(200) }
  const add = async (name: string, shop: number, role: string) => { const person = board.lobby.person(name), made = await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role }] }); expect(made.status).toBe(201); return { id: made.body.doc.id as number, c: await board.signIn(person) } }
  ;({ c: helper, id: helperId } = await add("Kofi Helper", north, "support")); ({ c: owner } = await add("Efe Owner", north, "owner")); ({ c: packer, id: packerId } = await add("Yaw Packer", north, "fulfilment")); ({ c: stranger } = await add("South Owner", south, "owner"))
})
afterAll(() => board?.stop())

describe("what customers ask", () => {
  it("goes to its own shop's list once, and an answer goes back", async () => {
    const [a, b] = await Promise.all([ask("Do you have it in red?"), ask("Do you have it in red?")])
    expect(b.ref).toBe(a.ref); expect(a).toMatchObject({ state: "waiting", stage: null, list: [{ from: "customer", words: "Do you have it in red?" }] })
    expect((await list(helper)).map((r) => r.ref)).toEqual([a.ref]); expect(await list(stranger, "waiting", south)).toEqual([])
    expect((await act(helper, a.ref, { do: "note", words: "Ask the store: a secret price" })).status).toBe(200)
    expect((await answer(helper, a.ref, "Yes, tomorrow.")).status).toBe(200)
    const now = (await look(a.ref))!
    expect(now).toMatchObject({ state: "answered", list: [{ from: "customer" }, { from: "shop", words: "Yes, tomorrow." }] })
    // Neither a note nor the name of whoever answered goes to the customer.
    expect(JSON.stringify(now)).not.toMatch(/secret price|Kofi/)
    const [mail, ...rest] = await mails(); expect(rest).toEqual([])
    expect(mail).toMatchObject({ shop: "north", ref: a.ref, to: "ama@example.test", lang: "fr", words: "Yes, tomorrow." })
    // Two servers of the shop ask at the same moment, and one of them sends it.
    const take = () => shopSays({ do: "take", shop: "north", message: mail!.message }).then((x) => x.body.yes)
    expect((await Promise.all([take(), take(), take()])).filter(Boolean)).toHaveLength(1); expect(await mails()).toEqual([])
    expect((await shopSays({ do: "mailed", shop: "south", message: mail!.message, sent: true })).body.yes).toBe(false)
    await shopSays({ do: "mailed", shop: "north", message: mail!.message, sent: false }); expect((await read(helper, a.ref)).body.list.at(-1).mail).toBe("failed")
    expect((await act(helper, a.ref, { do: "again", message: mail!.message })).status).toBe(200); expect(await mails()).toHaveLength(1)
    expect((await act(helper, a.ref, { do: "again", message: mail!.message })).status).toBe(409)
    await take(); await shopSays({ do: "mailed", shop: "north", message: mail!.message, sent: true }); expect((await read(helper, a.ref)).body.list.at(-1).mail).toBe("sent")
    // The dashboard's answer gets lost on the way. The same server asks again with its mark and may send it. Another one may not.
    await answer(helper, a.ref, "And by Friday in green."); const [late] = await mails(), by = print("one try"), other = print("another server"), on = (what: object) => shopSays({ shop: "north", message: late!.message, ...what }).then((x) => x.body.yes), stands = async () => (await read(helper, a.ref)).body.list.at(-1).mail
    expect([await on({ do: "take", by }), await on({ do: "take", by }), await on({ do: "take", by: other }), await on({ do: "take" })]).toEqual([true, true, false, false])
    expect(await on({ do: "mailed", sent: false, by: other })).toBe(false); expect(await stands()).toBe("sending")
    expect(await on({ do: "mailed", sent: false, by })).toBe(true); expect(await stands()).toBe("failed"); expect((await html(helper, "/admin/requests?shop=north")).text).toMatch(/One answer<\/b>|One answer may not have reached the customer/)
    // Staff send it again, and only then the news comes that it did arrive: it isn't sent a second time.
    await act(helper, a.ref, { do: "again", message: late!.message }); expect(await mails()).toHaveLength(1); expect(await on({ do: "mailed", sent: true, by })).toBe(true); expect(await mails()).toEqual([]); expect(await stands()).toBe("sent")
    expect((await html(helper, "/admin/requests?shop=north")).text).not.toContain("may not have reached the customer")
    // The customer writes again: it waits again, whoever had it still has it.
    const back = { do: "write", shop: "north", ref: a.ref, same: print("and blue"), words: "And in blue?" }
    await shopSays(back); await shopSays(back)
    expect((await look(a.ref))!).toMatchObject({ state: "waiting", list: [{}, {}, {}, { words: "And in blue?" }] }); expect(await list(helper, "mine")).toMatchObject([{ ref: a.ref, who: "Kofi Helper" }])
    await answer(helper, a.ref, "Yes.", { close: true }); await shopSays({ do: "rate", shop: "north", ref: a.ref, helped: true })
    expect((await look(a.ref))!).toMatchObject({ state: "closed", helped: true }); expect(await list(helper)).toEqual([])
  })
  it("no answer goes out over something the customer wrote meanwhile", async () => {
    const a = await ask("Is it heavy?"), seen = (await read(helper, a.ref)).body.list.at(-1).id
    await shopSays({ do: "write", shop: "north", ref: a.ref, same: print("cancel"), words: "Never mind the weight. Is it loud?" })
    expect((await act(helper, a.ref, { do: "answer", words: "Four kilos.", seen })).status).toBe(409)
    expect((await look(a.ref))!.list).toHaveLength(2)
  })
  it("another shop, and staff without the permission, learn nothing", async () => {
    const a = await ask("A private matter"), before = JSON.stringify(await look(a.ref))
    for (const c of [stranger, packer]) {
      expect((await read(c, a.ref)).status).toBe(403); expect((await c.call("GET", `/shops/${north}/requests`)).status).toBe(403)
      for (const body of [{ do: "note", words: "x" }, { do: "close" }, { do: "remove" }, { do: "give", to: null }]) expect((await act(c, a.ref, body)).status).toBe(403)
      const page = await html(c, `/admin/requests?shop=north&request=${a.ref}`); expect(page.text).not.toMatch(/private matter|Ama Secret|ama@example/i)
    }
    // In the own shop the other shop's number is no number at all.
    expect((await read(stranger, a.ref, south)).status).toBe(404); expect((await act(stranger, a.ref, { do: "close" }, south)).status).toBe(404); expect(await look(a.ref, "south")).toBeNull()
    expect((await shopSays({ do: "write", shop: "south", ref: a.ref, same: print("z"), words: "z" })).body.talk).toBeNull()
    // The ordinary API gives them to nobody, the platform's owner included.
    for (const c of [platform, owner, stranger]) for (const slug of ["requests", "request-messages"]) expect((await c.call("GET", `/${slug}`)).status).toBe(403)
    expect((await fetch(`${ORIGIN}/api/shops/${north}/requests`)).status).toBe(401)
    expect((await shopSays(fresh("x"), "wrong")).status).toBe(401); expect((await fetch(`${ORIGIN}/requests`)).status).toBe(401)
    expect(JSON.stringify(await look(a.ref))).toBe(before)
  })
  it("is given to people who may answer, and a return says how far it is", async () => {
    const a = await ask("It does not start", { kind: "return", topic: "return", order: { number: "1041", own: true } }); expect(a).toMatchObject({ kind: "return", stage: "asked", order: "1041" })
    expect((await act(helper, a.ref, { do: "give", to: packerId })).status).toBe(400); expect((await act(owner, a.ref, { do: "give", to: helperId })).status).toBe(200)
    expect((await act(helper, a.ref, { do: "stage", to: "lost" })).status).toBe(400); expect((await act(helper, a.ref, { do: "stage", to: "agreed" })).status).toBe(200)
    await act(helper, a.ref, { do: "urgent", on: true }); expect((await list(helper))[0]).toMatchObject({ ref: a.ref, urgent: true, who: "Kofi Helper" })
    expect((await look(a.ref))!.stage).toBe("agreed")
    // The day of the yes and the way back are for staff and whoever receives the goods. A no takes both away.
    const kept = () => board.kept(`select agreed_at is not null, way_back from requests where ref = '${a.ref}'`)[0]
    expect((await act(helper, a.ref, { do: "back", by: "pigeon" })).status).toBe(400); expect((await act(helper, a.ref, { do: "back", by: "collected" })).status).toBe(200); expect(kept()).toMatch(/^t\|collected/)
    await act(helper, a.ref, { do: "stage", to: "refused" }); expect(kept()).toMatch(/^f\|\s*$/); expect((await act(helper, a.ref, { do: "back", by: "brought" })).status).toBe(400); await act(helper, a.ref, { do: "stage", to: "agreed" })
    const q = await ask("No stage here"); expect((await act(helper, q.ref, { do: "stage", to: "agreed" })).status).toBe(400)
    // Somebody whose access has ended is no longer there to be given anything.
    board.sql(`update staff_shops set until = now() - interval '1 day' where _parent_id = ${helperId}`)
    expect((await act(owner, q.ref, { do: "give", to: helperId })).status).toBe(400); expect((await act(helper, q.ref, { do: "urgent", on: true })).status).not.toBe(200)
    board.sql(`update staff_shops set until = null where _parent_id = ${helperId}`); expect((await act(owner, q.ref, { do: "give", to: helperId })).status).toBe(200)
  })
  it("the history says who looked and what they did, and never names the customer", async () => {
    const all = await lines(north)
    expect(all.some((l) => /^Kofi Helper: Looked at request [2-9A-Z]{8}$/.test(l))).toBe(true); expect(all.some((l) => /^Efe Owner: Gave request [2-9A-Z]{8} to Kofi Helper$/.test(l))).toBe(true)
    expect(all.join("\n")).not.toMatch(/Ama|example\.test|tomorrow/); expect((await lines(south)).join("\n")).not.toMatch(/request/)
  })
  it("shows on the page, counts the times, and only the owner deletes", async () => {
    const page = await html(helper, "/admin/requests?shop=north"); expect(page.status).toBe(200)
    expect(page.text).toContain("Waiting for us"); expect(page.text).toContain("A request to return, order 1041"); expect(page.text).toMatch(/100%.*1 of 1 customers/s); expect(page.text).not.toContain("Ama Secret")
    const ref = (await list(helper))[0]!.ref, one = await html(helper, `/admin/requests?shop=north&request=${ref}`)
    expect(one.text).toContain("Ama Secret"); expect(one.text).toContain("Sent from the order's own page".replace("'", "&#x27;")); expect(one.text).toContain("Send answer"); expect(one.text).not.toContain(">Delete<")
    expect((await html(helper, "/admin")).text).toMatch(/\d questions? waits? for an answer/)
    // A copy of the shop's own data has the conversations, and the other shop's copy doesn't.
    expect((await owner.call("GET", `/shops/${north}/export`)).body.requests.map((r: { number: string }) => r.number)).toContain(ref); expect(JSON.stringify((await stranger.call("GET", `/shops/${south}/export`)).body)).not.toContain(ref)
    expect((await act(helper, ref, { do: "remove" })).status).toBe(403); expect((await act(owner, ref, { do: "remove" })).status).toBe(200)
    expect(await look(ref)).toBeNull(); expect(board.kept(`select count(*) from request_messages m left join requests r on r.id = m.request_id where r.id is null`)).toEqual(["0"])
  })
  it("a shop that keeps nothing here takes nothing", async () => {
    await platform.call("PATCH", `/shops/${south}`, { support: { on: true, list: false }, _status: "published" })
    expect((await shopSays({ ...fresh("For south"), shop: "south" })).status).toBe(404); expect((await shopSays({ ...fresh("For none"), shop: "west" })).status).toBe(404)
    for (const bad of [{ email: undefined }, { words: "" }, { kind: "order" }, { country: "Ghana" }]) expect((await shopSays({ ...fresh("Bad"), ...bad })).status).toBe(400)
  })
})

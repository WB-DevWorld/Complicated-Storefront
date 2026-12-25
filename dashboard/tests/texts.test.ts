// What a shop writes, over the dashboard's own API: landing pages, topics, questions, tables, new names and times, and that nothing of it reaches another shop.
import { randomUUID } from "node:crypto"
import sharp from "sharp"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { KEY, ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, north: number, south: number
const who = {} as Record<"publisher" | "editor" | "orders" | "southPublisher", Caller>
const PAST = "2026-01-01T08:00:00.000Z", LATER = "2090-01-01T08:00:00.000Z"

const words = (t: string) => ({ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", textFormat: 0, children: [{ type: "text", text: t, format: 0, detail: 0, mode: "normal", style: "", version: 1 }] })
const rich = (...children: object[]) => ({ root: { type: "root", format: "", indent: 0, version: 1, direction: "ltr", children } })
const block = (blockType: string, fields: object) => ({ type: "block", version: 2, format: "", fields: { id: randomUUID().replaceAll("-", "").slice(0, 24), blockType, ...fields } })
const body = rich(words("Words"))
const say = (a: { body: any }) => JSON.stringify(a.body?.errors ?? a.body ?? "")
/** What the shop would receive, and the shop itself must take it. */
const live = async (key: string) => { const { storefronts } = (await published()).body; parseStorefronts(storefronts); return storefronts.find((s: { id: string }) => s.id === key).content }
const make = async (caller: Caller, kind: string, data: object, status = 201) => { const a = await caller.call("POST", `/${kind}${kind === "topics" ? "" : (data as { _status?: string })._status === "published" ? "" : "?draft=true"}`, data); expect(a.status, say(a)).toBe(status); return a.body.doc }
const publish = (caller: Caller, kind: string, id: number, data: object = {}) => caller.call("PATCH", `/${kind}/${id}`, { ...data, _status: "published" })
const article = (shop: number, name: string, more: object = {}) => ({ shop, name, title: `About ${name}`, body, date: PAST, ...more })

beforeAll(async () => {
  board = await startDashboard()
  platform = await board.signIn(board.owner)
  const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs
  north = shops.find((s: { key: string }) => s.key === "north").id; south = shops.find((s: { key: string }) => s.key === "south").id
  for (const shop of [north, south]) { const a = await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null }, _status: "published" }); expect(a.status, say(a)).toBe(200) }
  const add = async (name: string, shop: number, role: string) => {
    const person = board.lobby.person(name), a = await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role }] })
    expect(a.status, say(a)).toBe(201)
    return board.signIn(person)
  }
  who.publisher = await add("North Publisher", north, "publisher"); who.editor = await add("North Editor", north, "editor")
  who.orders = await add("North Orders", north, "orders"); who.southPublisher = await add("South Publisher", south, "publisher")
})
afterAll(() => board?.stop())

describe("what a text can hold", () => {
  it("brings questions, a table, products, a button and a quote to the shop, and says what is not finished", async () => {
    const doc = await make(who.publisher, "articles", article(north, "blocks", { products: ["https://shop.example.com/gh/en/products/claw-hammer?x=1", "claw-hammer", "paint"], body: rich(words("Start"),
      block("questions", { title: "Asked often", questions: [{ ask: "Which size?", answer: rich(words("The small one.")) }] }),
      block("table", { title: "Sizes", rows: "Size | Weight\n--- | ---\nSmall | 2 kg\nLarge |" }),
      block("products", { products: ["claw-hammer"] }), block("button", { label: "See all", to: "/products" }), block("quote", { text: "It holds.", by: "Ama" })) }))
    const a = await publish(who.publisher, "articles", doc.id); expect(a.status, say(a)).toBe(200)
    const [text] = (await live("north")).articles.filter((x: { name: string }) => x.name === "blocks")
    expect(text.products).toEqual(["claw-hammer", "paint"])
    expect(text.body.en.slice(1)).toEqual([
      { kind: "questions", title: "Asked often", questions: [{ ask: "Which size?", answer: [{ kind: "paragraph", text: [{ text: "The small one." }] }] }] },
      { kind: "table", title: "Sizes", head: ["Size", "Weight"], rows: [["Small", "2 kg"], ["Large", ""]] },
      { kind: "products", products: ["claw-hammer"] }, { kind: "button", label: "See all", to: "/products" }, { kind: "quote", text: "It holds.", by: "Ama" }])
    for (const wrong of [block("table", { rows: "Only one line | here" }), block("button", { label: "Go", to: "javascript:alert(1)" }), block("products", { products: [] }), block("questions", { questions: [] })])
      expect((await publish(who.publisher, "articles", doc.id, { body: rich(words("Start"), wrong) })).status).toBe(400)
  })
  it("makes a landing page of the home page's parts, with words of its own for search engines and for sharing", async () => {
    const doc = await make(who.publisher, "pages", { shop: north, name: "spring", title: "Spring", searchTitle: "Spring offers for the garden", share: { title: "Look at this" }, parts: [{ blockType: "words", title: "Hello", body }], from: PAST, until: LATER })
    const a = await publish(who.publisher, "pages", doc.id); expect(a.status, say(a)).toBe(200)
    expect((await live("north")).pages.find((p: { name: string }) => p.name === "spring")).toMatchObject({ title: { en: "Spring" }, searchTitle: { en: "Spring offers for the garden" }, share: { title: { en: "Look at this" } }, from: PAST, until: LATER, parts: [{ kind: "words", title: { en: "Hello" } }] })
  })
  it("refuses times that leave no moment to see it", async () => {
    const wrong = await who.publisher.call("POST", "/articles?draft=true", article(north, "backwards", { until: "2025-01-01T00:00:00.000Z" }))
    expect(wrong.status).toBe(400); expect(say(wrong)).toContain("disappear before it appears")
  })
})

describe("names and topics", () => {
  it("remembers the name customers knew, and lets nobody else take it", async () => {
    const doc = await make(who.publisher, "articles", article(north, "old-name", { _status: "published" }))
    // A draft with a new name changes nothing for customers yet.
    expect((await who.editor.call("PATCH", `/articles/${doc.id}?draft=true`, { name: "never-seen", _status: "draft" })).status).toBe(200)
    const named = await publish(who.publisher, "articles", doc.id, { name: "new-name" }); expect(named.status, say(named)).toBe(200)
    expect((await live("north")).articles.find((x: { name: string }) => x.name === "new-name").former).toEqual(["old-name"])
    const taken = await who.editor.call("POST", "/articles?draft=true", article(north, "old-name")); expect(taken.status).toBe(400); expect(say(taken)).toContain("still leads there")
    // Another shop may use it: its addresses are its own.
    await make(who.southPublisher, "articles", article(south, "old-name", { _status: "published" }))
    const back = await publish(who.publisher, "articles", doc.id, { name: "old-name" }); expect(back.status, say(back)).toBe(200)
    expect((await live("north")).articles.find((x: { name: string }) => x.name === "old-name").former).toEqual(["new-name"])
    expect((await live("south")).articles.find((x: { name: string }) => x.name === "old-name").former ?? []).toEqual([])
  })
  it("keeps the pages of topics free, and shows a topic at once", async () => {
    const wrong = await who.publisher.call("POST", "/articles?draft=true", article(north, "topics")); expect(wrong.status).toBe(400)
    const topic = await make(who.publisher, "topics", { shop: north, title: "Painting at home", description: "Everything about paint." })
    expect(topic.name).toBe("painting-at-home")
    await make(who.publisher, "articles", article(north, "with-topic", { topics: [topic.id], _status: "published" }))
    const content = await live("north")
    expect(content.topics).toContainEqual(expect.objectContaining({ name: "painting-at-home", title: { en: "Painting at home" } }))
    expect(content.articles.find((x: { name: string }) => x.name === "with-topic").topics).toEqual(["painting-at-home"])
    expect((await who.publisher.call("DELETE", `/topics/${topic.id}`)).status).toBe(200)
    expect((await live("north")).articles.find((x: { name: string }) => x.name === "with-topic").topics ?? []).toEqual([])
  })
})

describe("who writes and who publishes", () => {
  it("tells whoever may publish what is ready, and takes the tick away then", async () => {
    const doc = await make(who.editor, "articles", article(north, "finished", { title: "Finished guide", ready: true, remark: "Please check the sizes" }))
    const seen = async (c: Caller) => (await (await c.go("/admin")).text()).includes("Finished guide")
    expect(await seen(who.publisher)).toBe(true); expect(await seen(who.southPublisher)).toBe(false); expect(await seen(who.orders)).toBe(false)
    const list = async (c: Caller) => (await (await c.go("/admin")).text()).includes("<h2>Ready to be checked</h2>")
    expect(await list(who.publisher)).toBe(true); expect(await list(who.editor)).toBe(false)
    expect((await publish(who.editor, "articles", doc.id)).status).toBe(403)
    const a = await publish(who.publisher, "articles", doc.id); expect(a.status, say(a)).toBe(200); expect(a.body.doc.ready).toBe(false)
    expect(JSON.stringify(await live("north"))).not.toContain("Please check the sizes")
    expect(await list(who.publisher)).toBe(false)
  })
  it("lets only whoever may publish make, change or delete a topic", async () => {
    const topic = await make(who.publisher, "topics", { shop: north, title: "Tools" })
    for (const c of [who.editor, who.orders, who.southPublisher]) {
      expect((await c.call("POST", "/topics", { shop: north, title: "Mine" })).status).toBeGreaterThanOrEqual(400)
      expect((await c.call("PATCH", `/topics/${topic.id}`, { title: "Mine" })).status).toBeGreaterThanOrEqual(403)
      expect((await c.call("DELETE", `/topics/${topic.id}`)).status).toBeGreaterThanOrEqual(403)
    }
    expect((await who.editor.call("GET", "/topics")).body.docs.length).toBeGreaterThan(0)
  })
})

describe("two shops side by side", () => {
  it("shows staff nothing of the other shop's texts, topics or places, also when both use the same names", async () => {
    const mine = await make(who.publisher, "topics", { shop: north, title: "Same", name: "same" }), theirs = await make(who.southPublisher, "topics", { shop: south, title: "Same but southern", name: "same" })
    const page = await make(who.southPublisher, "pages", { shop: south, name: "spring", title: "Southern spring", body, _status: "published" })
    for (const list of ["topics", "pages", "articles"]) expect(new Set((await who.publisher.call("GET", `/${list}?draft=true&depth=0&limit=200`)).body.docs.map((d: { shop: number }) => d.shop))).toEqual(new Set([north]))
    expect((await who.publisher.call("GET", `/topics/${theirs.id}`)).status).toBeGreaterThanOrEqual(403)
    expect((await who.publisher.call("GET", `/pages/${page.id}?draft=true`)).status).toBeGreaterThanOrEqual(403)
    const places = (await who.publisher.call("GET", `/shops/${north}/places`)).body
    expect(places.topics.map((t: { title: string }) => t.title)).toContain("Same"); expect(JSON.stringify(places)).not.toContain("outhern")
    for (const path of ["places", "find-products?q=hammer"]) { expect((await who.publisher.call("GET", `/shops/${south}/${path}`)).status).toBe(404); expect((await fetch(`${ORIGIN}/api/shops/${north}/${path}`)).status).toBe(401); expect((await who.orders.call("GET", `/shops/${north}/${path}`)).status).toBe(404) }
    expect(mine.id).not.toBe(theirs.id)
    expect((await live("north")).topics.find((t: { name: string }) => t.name === "same").title.en).toBe("Same")
    expect((await live("south")).topics.find((t: { name: string }) => t.name === "same").title.en).toBe("Same but southern")
    expect((await live("south")).pages.find((p: { name: string }) => p.name === "spring").parts).toBeUndefined()
  })
  it("takes no topic, article or picture of the other shop into a text", async () => {
    const topic = await make(who.southPublisher, "topics", { shop: south, title: "Foreign topic" }), other = await make(who.southPublisher, "articles", article(south, "foreign", { _status: "published" }))
    const picture = (await who.southPublisher.upload(south, "Foreign", await sharp({ create: { width: 60, height: 40, channels: 3, background: "#884400" } }).png().toBuffer())).body.doc
    for (const c of [who.publisher, platform]) for (const more of [{ topics: [topic.id] }, { related: [other.id] }, { picture: picture.id }, { share: { picture: picture.id } }]) {
      const a = await c.call("POST", "/articles", article(north, `stolen-${randomUUID().slice(0, 6)}`, { ...more, _status: "published" }))
      expect(a.status, JSON.stringify(more)).toBe(400)
    }
    const part = await who.publisher.call("POST", "/pages", { shop: north, name: "stolen", title: "Stolen", parts: [{ blockType: "banner", title: "Look", picture: picture.id }], _status: "published" }); expect(part.status).toBe(400)
    expect(JSON.stringify(await live("north"))).not.toContain("oreign")
  })
  it("moves no text to another shop, whoever asks", async () => {
    const doc = await make(who.publisher, "topics", { shop: north, title: "Staying" })
    await who.publisher.call("PATCH", `/topics/${doc.id}`, { shop: south }); await platform.call("PATCH", `/topics/${doc.id}`, { shop: south })
    expect((await platform.call("GET", `/topics/${doc.id}?depth=0`)).body.shop).toBe(north)
  })
  it("gives each shop the numbers of its own texts only", async () => {
    const row = (shop: string, reads: object, more: object = {}) => ({ shop, day: new Date().toISOString().slice(0, 10), country: "gh", steps: { visit: 5 }, sources: { direct: 5 }, emptyFor: {}, reads, ...more })
    const sent = await fetch(`${ORIGIN}/totals`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify({ batch: randomUUID(), totals: [row("north", { "pages/spring": 41 }, { landed: { "search pages/spring": 17 }, led: { "pages/spring": 9 } }), row("south", { "pages/spring": 73 })] }) })
    expect(sent.status, await sent.text()).toBe(204)
    const has = async (c: Caller, shop: string, ...what: string[]) => { const html = (await (await c.go(`/admin/totals?shop=${shop}`)).text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, ""); return what.filter((x) => html.includes(x)) }
    expect(await has(who.publisher, "north", "Pages and articles", ">Spring<", ">41<", ">17<", ">9<", ">73<")).toEqual(["Pages and articles", ">Spring<", ">41<", ">17<", ">9<"])
    expect(await has(who.publisher, "south", ">73<")).toEqual([])
    expect(await has(who.southPublisher, "south", ">73<", "Southern spring", ">41<")).toEqual([">73<", "Southern spring"])
  })
  it("gives a leaving shop its own topics and texts, and nobody else's", async () => {
    const file = await (await platform.go(`/api/shops/${south}/export`)).text()
    expect(file).toContain("Same but southern"); expect(file).toContain("Southern spring"); expect(file).not.toContain("Finished guide")
  })
})

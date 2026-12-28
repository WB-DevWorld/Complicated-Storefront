// What a text begins with, the advice about it, and the page with all of a shop's texts: the rules, and in the running dashboard with two shops.
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { contentSettings } from "@/settings/content"
import { editor } from "../src/from-file"
import { comingUp, listed, rowsOf } from "../src/overview"
import { blocks, pictureBook } from "../src/record"
import { MARK, STARTS, unfinished } from "../src/starts"
import { linkIdeas, weakText } from "../src/weak-text"
import { ORIGIN, published, startDashboard } from "./start"

const say = (...texts: string[]) => editor(texts.map((text) => ({ kind: "paragraph", text: [{ text }] })))!
const NOW = Date.parse("2026-06-01T00:00:00Z")

describe("the starts", () => {
  it("are texts the shop takes, in both languages, and each says that it is not finished", () => {
    for (const s of STARTS) for (const l of ["en", "fr"] as const) {
      const body = { [l]: blocks(editor(s.body[l]) as never, pictureBook([])) }, pages = [{ name: "x", title: { en: "X" }, body }]
      expect(body[l], s.id).toEqual(s.body[l]); expect(contentSettings.safeParse({ pages }).success, s.id).toBe(true)
      expect(unfinished({ content: { pages } }), s.id).toEqual(["X"]); expect(weakText(editor(s.body[l]))[0], s.id).toContain(MARK)
    }
    expect(unfinished({ content: { articles: [{ name: "y", body: { en: s("Done") } }] } })).toEqual([])
    function s(text: string) { return [{ kind: "paragraph", text: [{ text }] }] }
  })
})

describe("the advice", () => {
  it("asks for the answer first, sources and a summary only where they help", () => {
    const long = "word ".repeat(70), about = (title: string, state: unknown) => weakText(state, title).join(" ")
    expect(about("Which one?", say(long))).toContain("Answer it in the first two sentences"); expect(about("Which one", say(long))).not.toContain("Answer it"); expect(about("Which one?", say("This one.", long))).not.toContain("Answer it")
    const longer = say(...Array.from({ length: 10 }, () => long)); expect(about("", longer)).toContain("In short"); expect(about("", longer)).toContain("Sources")
    expect(about("", editor([{ kind: "short", points: ["x"] }, ...Array.from({ length: 10 }, () => ({ kind: "paragraph" as const, text: [{ text: long }] }))]))).not.toContain("In short")
  })
  it("offers links to what the text names, and not to what it leads to already", () => {
    const places = [{ name: "Paint", to: "/categories/paint" }, { name: "Paint brushes", to: "/categories/brushes" }, { name: "Saw", to: "/categories/saw" }, { name: "Ladders", to: "/categories/ladders" }]
    expect(linkIdeas(say("Paint brushes and a saw for painting"), places).map((x) => x.to)).toEqual(["/categories/brushes"])
    const state = editor([{ kind: "paragraph", text: [{ text: "Our " }, { text: "ladders", to: "/categories/ladders" }, { text: " and more ladders. Paint." }] }])
    expect(linkIdeas(state, places).map((x) => x.to)).toEqual(["/categories/paint"]); expect(linkIdeas(state, places, "/categories/paint")).toEqual([])
  })
})

describe("where each text stands", () => {
  it("tells what customers see from the public version, and counts the links from elsewhere", () => {
    const text = (id: number, name: string, more: object = {}) => ({ id, name, title: { en: `About ${name}` }, body: { en: say("x") }, updatedAt: "2026-05-01", _status: "published", ...more })
    const open = { pages: [text(1, "a"), text(2, "b", { from: "2026-07-01T00:00:00Z" })], articles: [text(3, "c", { date: "2025-01-01", until: "2026-05-01T00:00:00Z" }), text(4, "d", { date: "2025-01-01", until: "2026-06-05T00:00:00Z", hidden: true })] }
    const drafts = { pages: [text(1, "a", { _status: "draft", from: "2027-01-01T00:00:00Z" }), open.pages[1]!, text(5, "e", { _status: "draft", ready: true })], articles: open.articles }
    const p = (to: string) => ({ en: [{ kind: "paragraph", text: [{ text: "x", to }] }] })
    const rows = rowsOf({ drafts, open, now: NOW, record: { languages: ["en", "fr"], defaultLanguage: "en", content: { menus: [{ items: [{ to: "/pages/a", items: [{ to: "/articles/d#x" }] }] }], pages: [{ name: "a", body: p("/pages/a") }, { name: "b", body: p("/pages/a") }], articles: [{ name: "d", body: {}, related: ["c"] }] } } })
    expect(rows.map((r) => [r.name, r.state, r.changed, r.links, r.old])).toEqual([["a", "open", true, 2, false], ["b", "coming", false, 0, false], ["e", "draft", false, 0, false], ["c", "over", false, 1, false], ["d", "open", false, 1, true]])
    expect(rows[0]!.missing).toEqual(["fr"]); expect(rows[2]!.ready).toBe(true); expect(rows.filter((r) => listed(r, ["gh"])).map((r) => r.name)).toEqual(["a"]); expect(listed(rows[0]!, [])).toBe(false)
    expect(comingUp(rows, NOW).map((m) => [m.row.name, m.what])).toEqual([["d", "goes"], ["b", "appears"]])
  })
})

describe("in the running dashboard", () => {
  type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
  let board: Awaited<ReturnType<typeof startDashboard>>, owner: Caller, writer: Caller, orders: Caller, north: number, browser: Browser
  beforeAll(async () => {
    board = await startDashboard(); owner = await board.signIn(board.owner); browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
    const shops = (await owner.call("GET", "/shops?draft=true&depth=0")).body.docs, idOf = (key: string) => shops.find((s: { key: string }) => s.key === key).id
    north = idOf("north")
    for (const shop of [north, idOf("south")]) expect((await owner.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null }, _status: "published" })).status).toBe(200)
    const add = async (name: string, role: string) => { const person = board.lobby.person(name); expect((await owner.call("POST", "/staff", { name, person: person.id, shops: [{ shop: north, role }] })).status).toBe(201); return board.signIn(person) }
    writer = await add("North Publisher", "publisher"); orders = await add("North Orders", "orders")
    await owner.call("POST", "/articles", { shop: idOf("south"), name: "secret-south", title: "Secret of the south", body: say("x"), date: "2026-01-01T00:00:00.000Z", _status: "published" })
  })
  afterAll(async () => { await browser?.close(); await board?.stop() })
  const look = async (caller: Caller) => { const c = await browser.newContext({ viewport: { width: 1300, height: 1000 } }); await c.addCookies([...caller.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); return c.newPage() }

  it("begins an article and a landing page with their parts, keeps them in the draft, and publishes neither before they are finished", async () => {
    const page = await look(writer), failed: string[] = []
    page.on("pageerror", (e) => failed.push(e.message))
    for (const [kind, name] of [["articles", "Buying guide"], ["pages", "Landing page"]] as const) {
      await page.goto(`${ORIGIN}/admin/collections/${kind}/create`)
      await page.getByRole("button", { name }).click()
      // Gone with the first word, so that it can't write over anything.
      await expect.poll(() => page.locator(".starts").count()).toBe(0)
      await page.fill("#field-title", `Our ${name}`); if (kind === "pages") await page.fill("#field-name", "our-landing-page")
      await page.getByRole("button", { name: "Save draft" }).click(); await page.waitForURL((u) => /\/\d+$/.test(u.pathname))
      const id = Number(page.url().split("/").pop()), doc = (await writer.call("GET", `/${kind}/${id}?draft=true&depth=0`)).body
      if (kind === "articles") expect(blocks(doc.body, pictureBook([]))).toEqual(STARTS.find((s) => s.id === "buying")!.body.en)
      else { expect(doc.parts.map((p: { blockType: string }) => p.blockType)).toEqual(["banner", "newest", "words", "articles"]); expect(blocks(doc.parts[2].body, pictureBook([]))).toEqual(STARTS.find((s) => s.id === "landing")!.body.en) }
      const refused = await writer.call("PATCH", `/${kind}/${id}`, { _status: "published" }); expect(refused.status).toBe(400); expect(JSON.stringify(refused.body)).toContain(MARK)
      const done = await writer.call("PATCH", `/${kind}/${id}`, { ...(kind === "articles" ? { body: say("All of it is written now.") } : { parts: [{ blockType: "newest" }] }), _status: "published" }); expect(done.status, JSON.stringify(done.body)).toBe(200)
    }
    expect(failed).toEqual([])
  })
  it("shows all texts of the person's own shop, and nothing of another one", async () => {
    const page = await look(writer), text = async (to: string) => { await page.goto(ORIGIN + to); return page.locator(".work").innerText() }
    const all = await text("/admin/texts?shop=north"); expect(all).toContain("Our Buying guide"); expect(all).toContain("Our Landing page")
    // Asked for by name, it still answers with their own.
    const other = await text("/admin/texts?shop=south"); expect(other).not.toContain("Secret of the south"); expect(other).toContain("Our Buying guide")
    expect(await text("/admin/texts?shop=north&show=alone")).toContain("Our Landing page")
    const none = await look(orders); await none.goto(`${ORIGIN}/admin/texts?shop=north`); expect(await none.locator("body").innerText()).not.toContain("Our Buying guide")
  })
  it("brings a short answer, a hint and sources to the shop as they were typed", async () => {
    const block = (blockType: string, fields: object) => ({ type: "block", version: 2, format: "", fields: { id: blockType.padEnd(24, "0"), blockType, ...fields } }), body = (...more: object[]) => ({ root: { ...(say("Start") as { root: { children: object[] } }).root, children: [...(say("Start") as { root: { children: object[] } }).root.children, ...more] } })
    const made = await writer.call("POST", "/articles", { shop: north, name: "facts", title: "Facts", date: "2026-01-01T00:00:00.000Z", _status: "published", body: body(block("short", { points: "- One\n\n Two " }), block("note", { tone: "care", text: "Hot" }), block("sources", { sources: [{ name: "Label" }, { name: "Maker", to: "https://example.com/a" }] })) }); expect(made.status, JSON.stringify(made.body)).toBe(201)
    const { storefronts } = (await published())!.body, facts = storefronts.find((s: { id: string }) => s.id === "north").content.articles.find((a: { name: string }) => a.name === "facts")
    expect(facts.body.en.slice(1)).toEqual([{ kind: "short", points: ["One", "Two"] }, { kind: "note", tone: "care", text: "Hot" }, { kind: "sources", sources: [{ name: "Label" }, { name: "Maker", to: "https://example.com/a" }] }])
    for (const wrong of [block("sources", { sources: [{ name: "x", to: "javascript:alert(1)" }] }), block("short", { points: " \n" }), block("note", { tone: "tip", text: "" })]) expect((await writer.call("PATCH", `/articles/${made.body.doc.id}`, { body: body(wrong), _status: "published" })).status).toBe(400)
  })
})

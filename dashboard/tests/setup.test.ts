// A brand's first day: from a name to a shop that customers can open, led step by step. How it is meant: docs/architecture/SETTING-UP-A-SHOP.md.
import { readFileSync } from "node:fs"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { nextOf, partsOf } from "../src/setup"
import { ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, browser: Browser, north = 0, south = 0
const staff = {} as Record<"owner" | "manager" | "editor" | "content" | "support" | "elsewhere", Caller>, errors: string[] = []
const text = (t: string) => ({ root: { type: "root", format: "", indent: 0, version: 1, direction: "ltr", children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", textFormat: 0, children: [{ type: "text", text: t, detail: 0, format: 0, mode: "normal", style: "", version: 1 }] }] } })
const page = (name: string, body: object = text("Our own words.")) => platform.call("POST", "/pages?draft=true&depth=0", { shop: north, name, title: `The ${name} page`, body }).then((r) => { expect(r.status, JSON.stringify(r.body)).toBe(201); return { kind: "pages", id: r.body.doc.id as number, at: r.body.doc.updatedAt as string } })
const menu = (to: string) => platform.call("POST", "/menus?draft=true&depth=0", { shop: north, name: `To ${to}`, place: "side", items: [{ label: { en: "A page" }, to }] }).then((r) => { expect(r.status, JSON.stringify(r.body)).toBe(201); return { kind: "menus", id: r.body.doc.id as number, at: r.body.doc.updatedAt as string } })
const shopAt = async (id: number) => (await platform.call("GET", `/shops/${id}?draft=true&depth=0`)).body.updatedAt as string
const all = (c: Caller, id: number, body: object) => c.call("POST", `/shops/${id}/publish-all`, body)
const open = async (key: string) => ((await published()).body.storefronts as { id: string; content: { pages: { name: string }[]; menus?: object[] } }[]).find((s) => s.id === key)
const said = (r: { body: { errors?: { message: string }[] } }) => r.body.errors?.[0]?.message ?? ""
const as = async (who: Caller, width = 1280, scheme: "light" | "dark" = "light") => {
  const c = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme }); await c.addCookies([...who.jar].map(([name, value]) => ({ name, value, url: ORIGIN })))
  const p = await c.newPage(); p.setDefaultTimeout(10_000); p.on("pageerror", (e) => errors.push(e.message)); await p.goto(`${ORIGIN}/admin`); return p
}
const checked = async (p: Page, name: string) => {
  if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true })
  expect(await p.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(p.viewportSize()!.width)
  await p.evaluate(readFileSync("../node_modules/axe-core/axe.min.js", "utf8"))
  expect(await p.evaluate(async () => (await (window as unknown as { axe: { run: (on: unknown, how: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run({ include: [[".work, .desk"]] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 160)}`)), name).toEqual([])
}
const at = (p: Page, say: string) => p.locator(".way-now").getByRole("heading", { name: say }).waitFor()

beforeAll(async () => {
  board = await startDashboard({ PLATFORM_DOMAIN: "shops.test" }); platform = await board.signIn(board.owner)
  const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs as { id: number; key: string }[]
  north = shops.find((s) => s.key === "north")!.id; south = shops.find((s) => s.key === "south")!.id
  for (const [who, role, shop] of [["owner", "owner", north], ["manager", "manager", north], ["editor", "editor", north], ["content", "content", north], ["support", "support", north], ["elsewhere", "owner", south]] as const) {
    const p = board.lobby.person(`Setup ${who}`); expect((await platform.call("POST", "/staff", { name: `Setup ${who}`, person: p.id, shops: [{ shop, role }] })).status).toBe(201); staff[who] = await board.signIn(p)
  }
  // The test file has an address without https, which the form refuses. North and south are otherwise ready.
  for (const id of [north, south]) expect((await platform.call("PATCH", `/shops/${id}?draft=true`, { selling: { ratesUrl: null } })).status).toBe(200)
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
}, 120_000)
afterAll(async () => { await browser?.close(); await board?.stop() })

describe("the steps", () => {
  const bare = { defaultLanguage: "en", languages: ["en"], brand: {}, content: { menu: [], footer: [], pages: [] }, seo: {} }
  it("lead to the first one with something left for this person", () => {
    const dressed = { ...bare, brand: { primary: "#111111", accent: "#222222", header: "#333333", logoUrl: "https://a.test/a.png", icon: "own:///a", email: "a@a.test", tagline: { en: "Seeds" } } }
    expect(nextOf(partsOf(bare, 1, []), false)).toBe("look"); expect(nextOf(partsOf(dressed, 1, []), false)).toBe("pages")
  })
  it("don't call a page written while it still says what to write", () => {
    const begun = { id: 7, name: "delivery", body: { root: { children: [{ text: "✎ How long it takes" }] } } }, tasks = partsOf({ ...bare, content: { ...bare.content, pages: [{ name: "delivery" }] } }, 1, [begun])[1]!.tasks
    expect(tasks[0]).toMatchObject({ done: false, begun: true, to: "/admin/collections/pages/7" }); expect(tasks[1]).toMatchObject({ done: false, begin: "returns" })
  })
})

describe("publishing it all at once", () => {
  it("tries first and changes nothing, then does all of it or nothing", async () => {
    const contact = await page("contact"), side = await menu("/pages/contact"), shop = await shopAt(north), lines = () => board.sql("select count(*) from history")[0]
    const before = lines()
    // A menu that would lead nowhere is found by the trial, and nothing of the shop is public.
    const without = await all(platform, north, { texts: [side], shop, trial: true }); expect(without.status).toBe(400); expect(said(without)).toContain("contact")
    expect((await all(platform, north, { texts: [contact, side], shop, trial: true })).body).toEqual({ done: false })
    expect(lines()).toBe(before); expect(await open("north")).toBeUndefined(); expect(await shopAt(north)).toBe(shop)
    expect((await all(platform, north, { texts: [side], shop })).status).toBe(400); expect(lines()).toBe(before)
    const done = await all(platform, north, { texts: [side, contact], shop }); expect(done.status, JSON.stringify(done.body)).toBe(200)
    const now = await open("north"); expect(now!.content.pages.map((p) => p.name)).toContain("contact"); expect(now!.content.menus).toHaveLength(1)
  })
  it("publishes a menu and its new page together in a shop that is open", async () => {
    board.sql(`delete from menus; delete from _menus_v`)
    const news = await page("opening-hours"), side = await menu("/pages/opening-hours")
    const done = await all(staff.manager, north, { texts: [side, news], shop: null }); expect(done.status, JSON.stringify(done.body)).toBe(200); expect((await open("north"))!.content.pages.map((p) => p.name)).toContain("opening-hours")
  })
  it("refuses what somebody changed meanwhile, half-written texts, and what isn't the shop's", async () => {
    const late = await page("late"); await platform.call("PATCH", `/pages/${late.id}?draft=true`, { title: "Changed since" })
    const stale = await all(platform, north, { texts: [late], shop: null }); expect(stale.status).toBe(409); expect(said(stale)).toContain("Changed since")
    const half = await page("half", text("✎ What to write")), no = await all(platform, north, { texts: [half], shop: null }); expect(no.status).toBe(400); expect(said(no)).toContain("✎")
    expect((await all(platform, south, { texts: [{ ...half }], shop: null })).status).toBe(409)
    for (const bad of [{}, { texts: [], shop: null }, { texts: [{ kind: "staff", id: 1, at: late.at }], shop: null }, { texts: [{ kind: "pages", id: "1 or 1", at: late.at }], shop: null }, { texts: [], shop: "yesterday" }]) expect((await all(platform, north, bad)).status, JSON.stringify(bad)).toBe(400)
  })
  it("gives nobody more than their role does", async () => {
    const own = await page("own"), look = await shopAt(south)
    for (const who of ["editor", "content", "support", "elsewhere"] as const) expect((await all(staff[who], north, { texts: [own], shop: null })).status, who).toBe(403)
    // The first time is the platform owner's, whatever role somebody has in the shop.
    const first = await all(staff.elsewhere, south, { texts: [], shop: look }); expect(first.status).toBe(403); expect(said(first)).toContain("platform owner"); expect(await open("south")).toBeUndefined()
    expect((await staff.support.call("POST", `/shops/${north}/begin`, { what: "returns" })).status).toBe(403); expect((await staff.elsewhere.call("POST", `/shops/${north}/begin`, { what: "returns" })).status).toBe(403)
    expect((await staff.elsewhere.call("POST", `/shops/${north}/ask-to-open`, {})).status).toBe(403); expect((await staff.owner.call("POST", "/setup/start", { name: "Mine" })).status).toBe(403)
  })
  it("begins a page only once, also when pressed twice", async () => {
    const [a, b] = await Promise.all([0, 1].map(() => staff.content.call("POST", `/shops/${north}/begin`, { what: "returns" }))); expect(a!.status, JSON.stringify(a!.body)).toBe(200); expect(b!.body).toEqual(a!.body)
    expect((await platform.call("POST", `/shops/${north}/begin`, { what: "constructor" })).status).toBe(400)
  })
})

it("leads a brand from a name to an open shop, without anybody's help", async () => {
  const p = await as(platform); await p.goto(`${ORIGIN}/admin/setup?new=1`); await checked(p, "setup-1-new")
  await p.getByLabel("The name customers see").fill("Ama's Seeds"); await p.getByRole("button", { name: "Make the shop" }).click(); await at(p, "Make it look like your shop")
  const { id, key } = (await platform.call("GET", "/shops?draft=true&depth=0&where[name][equals]=Ama's Seeds")).body.docs[0] as { id: number; key: string }
  const person = board.lobby.person("Ama Brand"); await platform.call("POST", "/staff", { name: "Ama Brand", person: person.id, shops: [{ shop: id, role: "owner" }] })
  const brand = await board.signIn(person), a = await as(brand, 390, "dark")
  // Their first page says where to begin.
  await a.getByRole("heading", { name: "Set up your shop" }).waitFor(); await checked(a, "setup-2-first-page"); await a.locator(".tasks").getByRole("link", { name: "Ama's Seeds" }).click(); await at(a, "Make it look like your shop"); await checked(a, "setup-3-look")
  expect((await brand.call("PATCH", `/shops/${id}?draft=true`, { look: { primary: "#1246ab", accent: "#f2a516", header: "#ffffff" } })).status).toBe(200)
  await a.getByRole("link", { name: "Go on to “Pages”" }).or(a.getByRole("link", { name: "go on to “Pages”" })).click(); await at(a, "Write the pages customers look for"); await checked(a, "setup-4-pages")
  // A page begins with what to write, and the way back leads to the same step.
  await a.getByRole("button", { name: "Begin this page" }).last().click(); await a.waitForURL(/collections\/pages\/\d+/); await a.getByRole("link", { name: "Back to the set-up" }).click(); await at(a, "Write the pages customers look for"); await a.getByText("Begun").waitFor()
  const contact = (await brand.call("GET", `/pages?draft=true&depth=0&where[shop][equals]=${id}`)).body.docs[0]; expect(contact).toMatchObject({ name: "contact", title: "Contact us" })
  await a.goto(`${ORIGIN}/admin/setup?shop=${key}&step=links`); await a.getByRole("button", { name: "Make the menu" }).click(); await a.waitForURL(/collections\/menus\/\d+/)
  // What only the platform owner does is said, without a button. They can ask.
  await a.goto(`${ORIGIN}/admin/setup?shop=${key}&step=address`); await a.locator(".way-now").getByText("The platform owner’s turn").waitFor(); expect(await a.locator(".setup-tasks :is(a, button)").count()).toBe(0); await checked(a, "setup-5-address")
  await a.getByRole("link", { name: "Go on to “Publish”" }).click(); await a.getByText("The platform owner publishes a shop the first time.").waitFor(); await a.getByText("It still has lines that begin with").waitFor()
  await a.getByRole("button", { name: "Ask the platform owner to open it" }).click(); await a.getByText("Ama Brand asked the platform owner to open this shop").waitFor(); await checked(a, "setup-6-asked")
  expect((await brand.call("PATCH", `/pages/${contact.id}?draft=true`, { body: text("Call us on weekdays.") })).status).toBe(200)

  await p.goto(`${ORIGIN}/admin`); await p.getByRole("link", { name: "Open Ama's Seeds" }).click(); await p.getByText("The shop can’t open yet.").waitFor(); await checked(p, "setup-7-missing"); await p.getByText("Put in the shop's Medusa key", { exact: true }).waitFor()
  expect((await platform.call("PATCH", `/shops/${id}?draft=true`, { connection: { publishableKeyEnv: "AMA_KEY" } })).status).toBe(200)
  await p.reload(); await p.getByText("Checked: nothing stands in the way.").waitFor(); await checked(p, "setup-8-publish")
  await p.getByRole("checkbox", { name: "Contact us" }).uncheck(); await p.getByText("A link goes to the page contact, which is not there").waitFor(); expect(await p.getByRole("button", { name: "Publish the shop" }).isDisabled()).toBe(true)
  await p.getByRole("checkbox", { name: "Contact us" }).check(); await p.getByText("Checked: nothing stands in the way.").waitFor(); await p.getByRole("button", { name: "Publish the shop" }).click()
  await p.getByRole("heading", { name: "Customers see everything you made" }).waitFor(); await checked(p, "setup-9-open"); expect((await open(key))!.content).toMatchObject({ pages: [{ name: "contact" }], menus: [{ place: "footer" }] })

  // From now on the brand publishes its own changes in the same place.
  expect((await brand.call("PATCH", `/pages/${contact.id}?draft=true`, { title: "Call us" })).status).toBe(200); await a.goto(`${ORIGIN}/admin`); await a.getByRole("link", { name: "Look at the changes and publish" }).click(); await a.getByText("customers see an older one").waitFor(); await a.getByText("Checked: nothing").waitFor(); await checked(a, "setup-10-changes")
  await a.getByRole("button", { name: "Publish this" }).click(); await a.getByRole("heading", { name: "Customers see everything you made" }).waitFor()
  expect(errors).toEqual([])
}, 120_000)

it("counts every text that waits in a shop, also behind many newer ones of another", async () => {
  const write = async (shop: number, name: string) => expect((await platform.call("POST", "/articles?draft=true&depth=0", { shop, name, title: name, body: text("Words.") })).status).toBe(201)
  await write(south, "older"); for (let n = 0; n < 12; n++) await write(north, `newer-${n}`)
  const waits = async (kind: string, shop: number) => (await platform.call("GET", `/${kind}?draft=true&depth=0&limit=1&where[shop][equals]=${shop}&where[_status][not_equals]=published`)).body.totalDocs as number
  const home = (await (await platform.go("/admin")).text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, ""), cards = home.split('class="desk-shop"').slice(1)
  for (const [shop, least] of [[north, 12], [south, 1]] as const) {
    const n = await waits("articles", shop), card = cards.find((c) => c.includes(`/admin/collections/shops/${shop}"`)); expect(n).toBeGreaterThanOrEqual(least); expect(card).toContain(`${n} ${n === 1 ? "article" : "articles"}`); expect(card).toContain("not public yet")
  }
})

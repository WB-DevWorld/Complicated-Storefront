// The page where a shop's staff look at what other businesses want to sell, with the built back end beside the dashboard.
import { type Browser, chromium } from "playwright-core"
import sharp from "sharp"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "service" }, uuid = (x: number) => `00000000-0000-4000-8000-${String(x).padStart(12, "0")}`
const host = `biz_${uuid(1)}`, seller = `biz_${uuid(2)}`, store = `sto_${uuid(1)}`, place = `plc_${uuid(2)}`
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, clerk: Caller, looker: Caller, southerner: Caller, north: number, south: number, hash: string, foreign: string, browser: Browser | undefined, n = 0
const add = async (shop: number, permissions: string[]) => {
  const name = `Person ${++n}`, person = board.lobby.person(name), role = await platform.call("POST", "/roles/save", { shop, name: `Role ${n}`, permissions }); expect(role.status).toBe(200)
  expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role: "custom", custom: role.body.id }] })).status).toBe(201)
  return board.signIn(person)
}
const page = async (c: Caller, query = "") => (await (await c.go(`/admin/offers?shop=north${query}`)).text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replaceAll("&#x27;", "'")
const decide = (c: Caller, body: object, shop = north) => c.call("POST", `/shops/${shop}/offers`, body)
/** What a seller does, whose own pages are elsewhere. */
const back = async <T>(what: string, body: object): Promise<T> => { const a = await fetch(`${board.back!.settings.BACKEND_URL}/catalogue/${what}`, { method: "POST", headers: { authorization: `Bearer ${board.back!.settings.BACKEND_KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) }); expect(a.status, what).toBe(200); return a.json() as Promise<T> }
type Offer = { id: string; revision: number; state: string; answer: string | null; versions: { id: string }[] }
const person = { id: "prs_1", name: "Kofi Seller" }, one = (offer: string) => back<Offer>("one", { place, offer })
const make = async (name: string) => {
  const { offer } = await back<{ offer: string }>("make", { place, person, currency: "GHS", language: "en", what: { name, description: "Fired twice.\nHolds two litres.", brand: "Asanka", pictures: [hash], versions: [{ choice: "Small", code: "P-1" + name, price: "12.50", stock: "3" }, { choice: "Large", price: "20", stock: "1" }] } })
  await back("move", { place, person, offer, revision: 1, to: "ask" }); return offer
}
const picture = (colour: string) => sharp({ create: { width: 600, height: 500, channels: 3, background: colour } }).png().toBuffer()

beforeAll(async () => {
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  for (const line of [`insert into registry.businesses (id, name, country) values ('${host}', 'Host', 'GH'), ('${seller}', 'Kofi Pots', 'GH')`, `insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${host}', 'north', 'North', 'marketplace', 'open')`, `insert into registry.places (id, business, host, store, name, handle) values ('${place}', '${seller}', '${host}', '${store}', 'Kofi Pots', 'kofi-pots')`]) board.back!.sql(line)
  const hashOf = async (colour: string) => { const made = await platform.upload(south, "Pot", await picture(colour)); expect(made.status).toBe(201); return board.sql(`select hash from pictures where id = ${made.body.doc.id}`)[0]! }
  hash = await hashOf("#b5651d"); foreign = await hashOf("#123456")
  clerk = await add(north, ["offers.decide"]); looker = await add(north, ["products.see", "orders.see"]); southerner = await add(south, ["offers.decide"])
})
afterAll(async () => { await browser?.close(); await board?.stop() })

it("isn't there until it is switched on", async () => {
  expect((await clerk.go("/admin/offers")).status).toBe(404); expect(await (await clerk.go("/admin")).text()).not.toContain("/admin/offers"); expect((await decide(clerk, { do: "release" })).status).toBe(409)
  settings.BACKEND_PARTS = "service catalogue"; await board.nextDay()
  expect(await (await clerk.go("/admin")).text()).toContain("/admin/offers"); expect(await page(clerk)).toContain("Nothing waits for you")
})

it("lets only staff with the permission in this shop see and decide", async () => {
  const offer = await make("Clay pot"), at = `/api/shops/${north}/offers/${offer}/pictures/`
  expect(await page(clerk)).toContain("Clay pot"); expect(await page(clerk, `&offer=${offer}`)).toContain("Holds two litres")
  const shot = await clerk.go(at + hash); expect(shot.status).toBe(200); expect(shot.headers.get("content-type")).toBe("image/webp"); expect((await clerk.go(at + foreign)).status).toBe(404)
  for (const c of [looker, southerner]) {
    for (const query of ["", `&offer=${offer}`]) expect(await page(c, query)).not.toContain("Clay pot")
    expect((await decide(c, { do: "release", offer, revision: 2 })).status).toBe(403); expect((await c.go(at + hash)).status).toBe(404)
  }
  // An offer of another shop opens nothing in one's own.
  expect((await decide(southerner, { do: "release", offer, revision: 2 }, south)).status).toBe(404); expect((await southerner.go(`/api/shops/${south}/offers/${offer}/pictures/${hash}`)).status).toBe(404)
  expect((await decide(clerk, { do: "release", offer, revision: 1 })).status).toBe(409); expect((await decide(clerk, { do: "sell", offer, revision: 2 })).status).toBe(400); expect((await decide(clerk, { do: "return", offer, revision: 2, words: " " })).status).toBe(400)
  expect(await one(offer)).toMatchObject({ state: "draft" })
})

it("is decided on the page itself, and each decision has its line in the history", async () => {
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }); await context.addCookies([...clerk.jar].map(([name, value]) => ({ name, value, url: ORIGIN })))
  const p = await context.newPage(), shot = async (name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }, bowl = await make("Bowl")
  await p.goto(`${ORIGIN}/admin/offers?shop=north`); await shot("offers"); await p.getByRole("link", { name: "Bowl" }).click()
  await p.getByLabel("Or say what has to change").fill("Whose photo is this?"); await p.getByRole("button", { name: "Send it back" }).click(); await p.getByRole("link", { name: "Clay pot" }).waitFor(); expect(await p.getByRole("link", { name: "Bowl" }).count()).toBe(0)
  const sent = await one(bowl); expect(sent).toMatchObject({ state: "draft", answer: "Whose photo is this?" })
  await back("move", { place, person, offer: bowl, revision: sent.revision, to: "ask" })
  await p.goto(`${ORIGIN}/admin/offers?shop=north&offer=${bowl}`); await expect.poll(() => p.locator(".offer-pictures img").first().evaluate((i) => (i as unknown as { naturalWidth: number }).naturalWidth)).toBe(600); await shot("offer-new")
  await p.getByRole("button", { name: "Show it in the shop" }).click(); await p.getByRole("link", { name: "Clay pot" }).waitFor(); await expect.poll(async () => (await one(bowl)).state).toBe("live")
  // A change of something on sale: the page shows both.
  const now = await one(bowl); await back("save", { place, person, offer: bowl, revision: now.revision, what: { name: "Miracle bowl", versions: [{ choice: "Huge", price: "30", stock: "1" }] } }); await back("move", { place, person, offer: bowl, revision: now.revision + 1, to: "ask" })
  await p.goto(`${ORIGIN}/admin/offers?shop=north&offer=${bowl}`); await p.getByText("Now in the shop: Bowl").waitFor(); await p.getByText("Wants to change").waitFor(); await shot("offer-changed")
  await p.setViewportSize({ width: 390, height: 844 }); await p.reload(); await p.getByText("Wants to change").waitFor(); await shot("offer-phone"); expect(await p.evaluate("document.documentElement.scrollWidth <= innerWidth")).toBe(true)
  const lines = (await platform.call("GET", `/history?limit=200&depth=0&where[what][equals]=offers`)).body.docs.map((l: { who: string; words: string }) => `${l.who}: ${l.words}`) as string[]
  expect(lines.some((l) => /^Person \d+: Sent back the offer bowl-/.test(l))).toBe(true); expect(lines.some((l) => /^Person \d+: Let the offer bowl-.* be shown/.test(l))).toBe(true); expect(JSON.stringify(lines)).not.toContain("Whose photo")
})

it("says so while the back end is away", async () => {
  await board.back!.away(); expect(await page(clerk)).toContain("The sellers' offers can't be reached right now"); expect((await decide(clerk, { do: "release", offer: "off_1", revision: 1 })).status).toBe(503)
  await board.back!.starts(); expect(await page(clerk)).toContain("Clay pot")
})

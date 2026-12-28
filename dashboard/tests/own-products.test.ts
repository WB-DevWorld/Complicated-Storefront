// The products that a store sells itself: added, put on sale and changed by its own people, with the built back end, and closed to everybody else.
import { type Browser, chromium, type Page } from "playwright-core"
import sharp from "sharp"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = {}, uuid = (x: number) => `00000000-0000-4000-8000-${String(x).padStart(12, "0")}`
const biz = (x: number) => `biz_${uuid(x)}`, store = `sto_${uuid(1)}`, place = `plc_${uuid(1)}`, other = `sto_${uuid(2)}`, at = `/business/${store}/products`
let board: Awaited<ReturnType<typeof startDashboard>>, kwame: Caller, writer: Caller, looker: Caller, clerk: Caller, stranger: Caller, browser: Browser, p: Page, offer: string
const sql = (line: string) => board.back!.sql(line), row = () => JSON.parse(sql(`select json_build_object('state', state, 'revision', revision, 'asked', asked_at is not null) from catalogue.offers where id = '${offer}'`)[0]!) as { state: string; revision: number; asked: boolean }
const picture = sharp({ create: { width: 700, height: 500, channels: 3, background: "#b5651d" } }).png().toBuffer(), cookies = (c: Caller) => [...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))
const shot = async (name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }
const text = async (c: Caller, path = at) => (await c.go(path)).text()

beforeAll(async () => {
  board = await startDashboard(settings, true)
  sql(`insert into registry.businesses (id, name, country) values ('${biz(1)}', 'Clay House Ltd', 'GH'), ('${biz(2)}', 'Other Ltd', 'GH');
    insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${biz(1)}', 'north', 'Clay House', 'single', 'open'), ('${other}', '${biz(2)}', 'elsewhere', 'Elsewhere', 'single', 'open');
    insert into registry.places (id, store, host, business, name, handle, status) values ('${place}', '${store}', '${biz(1)}', '${biz(1)}', 'Clay House', 'clay-house', 'active'), ('plc_${uuid(2)}', '${other}', '${biz(2)}', '${biz(2)}', 'Elsewhere', 'elsewhere', 'active')`)
  const joins = async (name: string, business: number, rights: string | null) => { const person = board.lobby.person(name); sql(`insert into registry.people (person, name, business, owner, rights, given_by) values ('${person.id}', '${name}', '${biz(business)}', ${rights === null}, '{${rights ?? ""}}', 'test')`); return board.signIn(person) }
  kwame = await joins("Kwame Owner", 1, null); writer = await joins("Efua Writes", 1, "offers.edit"); looker = await joins("Esi Looks", 1, "offers.see"); clerk = await joins("Yaw Money", 1, "money.see"); stranger = await joins("Ama Elsewhere", 2, null)
  // Only now: from then on the dashboard tells the registry its shops by itself, and would make this store first.
  settings.BACKEND_PARTS = "registry"; await board.nextDay()
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const context = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 }); await context.addCookies(cookies(kwame)); p = await context.newPage(); p.on("dialog", (d) => void d.accept())
})
afterAll(async () => { await browser?.close(); await board?.stop() })

it("isn't there until it is switched on", async () => {
  expect((await kwame.go(at)).status).toBe(404); expect(await text(kwame, `/business/${store}`)).not.toContain(at); expect((await kwame.call("POST", `/business/${store}/offers/save`, { what: { name: "Pot" } })).status).toBe(404)
  settings.BACKEND_PARTS = "registry catalogue"; await board.nextDay(); expect(await text(kwame)).toContain("There are no products yet")
})

it("lets the owner add a product and put it on sale without asking anybody", async () => {
  await p.goto(`${ORIGIN}/business/${store}`); await p.getByRole("link", { name: "Products" }).click(); await p.getByRole("link", { name: "Add a product" }).click(); await shot("own-new")
  await p.getByLabel("Name of the product").fill("Clay bowl"); await p.getByRole("button", { name: "Save" }).click(); await p.getByRole("heading", { name: "Clay bowl" }).waitFor(); offer = new URL(p.url()).searchParams.get("offer")!
  await p.getByLabel("Price in").fill("80"); await p.getByRole("button", { name: "Save and put on sale" }).click(); await p.getByText("Missing: a description, a picture, how many pieces").waitFor(); expect(row().state).toBe("draft")
  await p.getByLabel("Description").fill("Holds soup for four."); await p.getByLabel("Pieces").fill("10"); await p.getByLabel("Your own code").fill("BOWL-1"); await p.getByLabel("Add pictures").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await picture }); await expect.poll(() => p.locator(".offer-pictures img").count()).toBe(1); await shot("own-form")
  await p.getByRole("button", { name: "Save and put on sale" }).click(); await p.getByText("On sale", { exact: true }).waitFor(); expect(row()).toMatchObject({ state: "live", asked: false }); await shot("own-live")
  await expect.poll(() => p.locator(".offer-pictures img").first().evaluate((i) => (i as unknown as { naturalWidth: number }).naturalWidth)).toBe(700)
  // New words are shown by the second button, not by saving alone.
  await p.getByLabel("Name of the product").fill("Clay soup bowl"); await p.getByRole("button", { name: "Save", exact: true }).click(); await p.getByText("Changes that customers don’t see yet").waitFor(); await p.getByRole("button", { name: "Save and show to customers" }).click(); await p.getByText("On sale", { exact: true }).waitFor()
  // On a slow connection what was refused shows only with the new form, or the next words would be typed into the old one.
  let go = () => {}; const wait = new Promise<void>((done) => { go = done }), refused = p.getByText("Customers see everything already."), answered = p.waitForResponse((r) => r.url().endsWith("/offers/release")); await p.route((url) => url.searchParams.has("_rsc"), async (r) => { await wait; await r.continue() })
  await p.getByRole("button", { name: "Save and show to customers" }).click(); expect((await answered).status()).toBe(400); await p.waitForTimeout(300); expect(await refused.count()).toBe(0); go(); await refused.waitFor(); await p.unrouteAll()
  expect(await p.content()).not.toMatch(/the store to look|Your offers|this offer/)
  await p.getByRole("link", { name: "All products" }).click(); await p.getByText("Clay soup bowl").waitFor(); await shot("own-list")
  await p.setViewportSize({ width: 390, height: 844 }); await p.getByRole("link", { name: "Clay soup bowl" }).click(); await p.getByRole("button", { name: "Pause this product" }).waitFor(); await shot("own-phone"); expect(await p.evaluate("document.documentElement.scrollWidth <= innerWidth")).toBe(true)
})

it("lets a helper write and ask, and the owner decide", async () => {
  const api = `/business/${store}/offers`; expect(await text(writer)).toContain("Add a product")
  expect((await writer.call("POST", `${api}/save`, { offer, revision: row().revision, what: { brand: "Asanka" } })).status).toBe(200); expect(await text(writer, `${at}?offer=${offer}`)).toContain("Save and ask to show it")
  expect((await writer.call("POST", `${api}/release`, { offer, revision: row().revision })).status).toBe(403); expect((await writer.call("POST", `${api}/move`, { offer, revision: row().revision, to: "ask" })).status).toBe(200)
  expect(await text(kwame)).toContain("Somebody asked to show it"); expect((await kwame.call("POST", `${api}/release`, { offer, revision: row().revision })).status).toBe(200); expect(row()).toMatchObject({ state: "live", asked: false })
  expect(await text(looker, `${at}?offer=${offer}`)).toContain("You may look at the products here"); expect(await text(looker)).not.toContain("Add a product"); expect((await looker.call("POST", `${api}/save`, { offer, revision: row().revision, what: { brand: "Mine" } })).status).toBe(403)
  expect(await text(clerk)).toContain("You may not see the products here"); expect(await text(clerk, "/business")).not.toContain(at)
})

it("opens nothing to another business, and nothing of a store whose products come from the PIM", async () => {
  const hash = sql("select value->>0 from catalogue.said where code = 'pictures'")[0]!, file = (id: string) => `/api/business/${id}/offers/${offer}/pictures/${hash}`, act = { offer, revision: row().revision }
  expect((await kwame.go(file(store))).status).toBe(200); expect((await stranger.go(at)).status).toBe(404); expect((await stranger.go(file(store))).status).toBe(404); expect((await stranger.go(file(other))).status).toBe(404)
  // Neither at the store, nor through one's own.
  for (const id of [store, other]) for (const [what, more] of [["save", { what: { name: "Mine" } }], ["move", { to: "end", place }], ["release", {}]] as const) expect((await stranger.call("POST", `/business/${id}/offers/${what}`, { ...act, ...more })).status, `${id} ${what}`).toBe(404)
  expect((await kwame.go(`/business/${place}/products`)).status).toBe(404); expect(await (await fetch(`${ORIGIN}${at}`)).text()).not.toMatch(/Clay/); expect(row().state).toBe("live")
  sql(`update registry.businesses set ours = true where id = '${biz(1)}'`); expect(await text(kwame)).toContain("They come from the PIM"); expect((await kwame.call("POST", `/business/${store}/offers/save`, { what: { name: "Pot" } })).status).toBe(409)
})

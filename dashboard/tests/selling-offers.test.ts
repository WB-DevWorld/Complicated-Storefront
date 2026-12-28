// A seller's own offers: written, asked and changed on their own pages, with the built back end, and closed to everybody else.
import { type Browser, chromium, type Page } from "playwright-core"
import sharp from "sharp"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "sellers" }, uuid = (x: number) => `00000000-0000-4000-8000-${String(x).padStart(12, "0")}`
const host = `biz_${uuid(1)}`, store = `sto_${uuid(1)}`, app = (x: number) => `app_${uuid(x)}`
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, ama: Caller, kofi: Caller, stranger: Caller, browser: Browser, p: Page, offer: string
const picture = (background: string) => sharp({ create: { width: 700, height: 500, channels: 3, background } }).png().toBuffer()
const cookies = (c: Caller) => [...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))
const upload = (c: Caller | null, id: string, body: Buffer, more: Record<string, string> = {}) => fetch(`${ORIGIN}/api/selling/${id}/pictures`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/octet-stream", ...(c ? { cookie: [...c.jar].map(([k, v]) => `${k}=${v}`).join("; ") } : {}), ...more }, body: new Uint8Array(body) })
const shot = async (name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }
const row = () => JSON.parse(board.back!.sql(`select json_build_object('state', state, 'revision', revision, 'asked', asked_at is not null) from catalogue.offers where id = '${offer}'`)[0]!) as { state: string; revision: number; asked: boolean }

/** Joining has its own test. This seller is approved. */
async function seller(x: number, name: string) {
  const person = board.lobby.person(name), business = `biz_${uuid(x)}`, place = `plc_${uuid(x)}`
  board.back!.sql(`insert into registry.businesses (id, name, country) values ('${business}', '${name}', 'GH'); insert into registry.places (id, business, host, store, name, handle) values ('${place}', '${business}', '${host}', '${store}', '${name}', 'seller-${x}');
    insert into sellers.applications (id, business, store, seller, place, number, status, name, approved_at, person, person_name) values ('${app(x)}', '${host}', '${store}', '${business}', '${place}', ${x}, 'approved', '${name}', now(), '${person.id}', '${name}'); ${holds(x, person.id, name, true)}`)
  return board.signIn(person)
}
const holds = (x: number, person: string, name: string, owner: boolean, rights = "") => `insert into registry.people (person, name, business, place, owner, rights, given_by) values ('${person}', '${name}', 'biz_${uuid(x)}', 'plc_${uuid(x)}', ${owner}, '{${rights}}', 'test')`
beforeAll(async () => {
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  board.back!.sql(`insert into registry.businesses (id, name, country) values ('${host}', 'Host', 'GH'); insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${host}', 'north', 'The north market', 'marketplace', 'open'); insert into sellers.stores (store, business) values ('${store}', '${host}')`)
  ama = await seller(2, "Ama Pots"); kofi = await seller(3, "Kofi Pans"); stranger = await board.signIn(board.lobby.person("Yaw Stranger"))
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const context = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 }); await context.addCookies(cookies(ama)); p = await context.newPage(); p.on("dialog", (d) => void d.accept())
})
afterAll(async () => { await browser?.close(); await board?.stop() })

it("isn't there until offers are switched on", async () => {
  expect(await (await ama.go(`/selling/${app(2)}?see=offers`)).text()).not.toContain("Your offers"); expect((await upload(ama, app(2), await picture("#111111"))).status).toBe(404)
  settings.BACKEND_PARTS = "sellers catalogue"; await board.nextDay()
  expect(await (await ama.go(`/selling/${app(2)}?see=offers`)).text()).toContain("There are none yet")
})

it("lets a seller write an offer, add pictures and versions, and ask the store", async () => {
  await p.goto(`${ORIGIN}/selling/${app(2)}`); await p.getByRole("link", { name: "Offers" }).click(); await p.getByRole("link", { name: "Make a new offer" }).click()
  await p.getByLabel("Name of the product").fill("Clay pot"); await p.getByRole("button", { name: "Save" }).click(); await p.getByRole("heading", { name: "Clay pot" }).waitFor(); offer = new URL(p.url()).searchParams.get("offer")!
  // What is missing is said, and what was typed is kept.
  await p.getByLabel("Price in").fill("12.50"); await p.getByRole("button", { name: "Save and ask" }).click(); await p.getByText("this is missing: a description, a picture, how many pieces").waitFor(); await expect.poll(() => p.getByLabel("Price in").inputValue()).toBe("12.50"); await shot("selling-missing")
  await p.getByLabel("Description").fill("Fired twice.\nHolds <b>two</b> litres.")
  await p.getByLabel("Add pictures").setInputFiles([{ name: "a.png", mimeType: "image/png", buffer: await picture("#b5651d") }, { name: "b.png", mimeType: "image/png", buffer: await picture("#1d65b5") }]); await expect.poll(() => p.locator(".offer-pictures img").count()).toBe(2)
  await p.getByRole("button", { name: "Show picture 2 first" }).click(); await p.getByRole("button", { name: "Add a version" }).click()
  const [first, second] = [p.getByRole("group", { name: "Version 1" }), p.getByRole("group", { name: "Version 2" })]
  await first.getByLabel("What sets it apart").fill("Small"); await first.getByLabel("Pieces").fill("3"); await second.getByLabel("What sets it apart").fill("Large"); await second.getByLabel("Price in").fill("20"); await second.getByLabel("Pieces").fill("1"); await shot("selling-form")
  await p.getByRole("button", { name: "Save and ask" }).click(); await p.getByRole("heading", { name: "The store is looking" }).waitFor(); expect(row()).toMatchObject({ state: "draft", asked: true }); await shot("selling-asked")
  await expect.poll(() => p.locator(".offer-pictures img").first().evaluate((i) => (i as unknown as { naturalWidth: number }).naturalWidth)).toBe(700)
  expect(await (await platform.go("/admin/offers?shop=north")).text()).toContain("Clay pot")
})

it("keeps a count that nobody typed again, and shows what waits", async () => {
  expect((await platform.call("POST", `/shops/${board.sql("select id from shops where key = 'north'")[0]}/offers`, { do: "release", offer, revision: row().revision })).status).toBe(200); expect(row().state).toBe("live")
  const counts = () => board.back!.sql("select count(*) from catalogue.figures where what = 'stock'")[0]
  await p.reload(); await p.getByText("On sale", { exact: true }).waitFor(); const before = counts(); await p.getByRole("group", { name: "Version 1" }).getByLabel("Price in").fill("13"); await p.getByRole("button", { name: "Save", exact: true }).click(); await p.getByText("Saved.").waitFor()
  expect(counts()).toBe(before); expect(board.back!.sql(`select min(price) from catalogue.offer_versions where offer = '${offer}'`)[0]).toBe("1300")
  await p.getByLabel("Name of the product").fill("Clay cooking pot"); await p.getByRole("button", { name: "Save", exact: true }).click(); await p.getByText("On sale, with changes to send").waitFor()
  await p.setViewportSize({ width: 390, height: 844 }); await shot("selling-phone"); expect(await p.evaluate("document.documentElement.scrollWidth <= innerWidth")).toBe(true); await p.setViewportSize({ width: 1100, height: 900 })
  await p.getByRole("button", { name: "Pause this offer" }).click(); await p.getByRole("button", { name: "Put it back on sale" }).click(); await p.getByRole("button", { name: "Pause this offer" }).waitFor(); expect(row().state).toBe("live")
  await p.getByRole("link", { name: "All your offers" }).click(); await p.getByText("from").waitFor(); await shot("selling-list")
})

it("takes no typing between a save and the new form, which would be lost", async () => {
  await p.goto(`${ORIGIN}/selling/${app(2)}?see=offers&offer=${offer}`); const brand = p.getByLabel("Brand"), form = p.locator("form.people-form"); await brand.fill("Asan")
  // A slow connection: the page comes again long after the save.
  let go = () => {}; const wait = new Promise<void>((done) => { go = done }); await p.route((url) => url.searchParams.has("_rsc"), async (r) => { await wait; await r.continue() })
  await p.getByRole("button", { name: "Save", exact: true }).click(); await expect.poll(() => form.evaluate((f) => (f as unknown as { inert: boolean }).inert)).toBe(true); expect(await p.getByText("Saved.").count()).toBe(0)
  go(); await p.getByText("Saved.").waitFor(); expect(await form.evaluate((f) => (f as unknown as { inert: boolean }).inert)).toBe(false); await p.unrouteAll(); await brand.fill("Asanka pots"); await p.getByRole("button", { name: "Save", exact: true }).click(); await expect.poll(() => board.back!.sql("select value #>> '{}' from catalogue.said where code = 'brand' order by id desc limit 1")[0]).toBe("Asanka pots"); await p.getByText("Saved.").waitFor()
})

it("shows what is left to sell, and what is sold out", async () => {
  const at = `/selling/${app(2)}?see=offers`, [small, large] = board.back!.sql(`select v.id from catalogue.versions v join catalogue.offer_versions ov on ov.version = v.id where ov.offer = '${offer}' order by v.place`), text = async (path: string) => (await ama.go(path)).text()
  expect(await text(`${at}&offer=${offer}`)).not.toContain("Left to sell")
  board.back!.sql(`insert into registry.names (system, kind, theirs, business, store) values ('medusa', 'sales_channel', 'sc_north', '${host}', '${store}'); insert into stock.channels (channel, read_at) values ('sc_north', now());
    insert into stock.variants (channel, product, variant, title, on_sale, made_at, categories, sku, counted, backorder, placed, available, first_day, seen_in_stock) select 'sc_north', 'prod_pot', 'variant_' || n, 'Pot', true, now(), '{}', sku, true, false, true, n, now(), true from (values (2, '${small}'), (0, '${large}')) x (n, sku)`)
  await p.goto(`${ORIGIN}${at}&offer=${offer}`); const box = p.locator(".box", { hasText: "Left to sell" }); await box.waitFor(); expect(await box.innerText()).toMatch(/Small\s+2\s+Large\s+Sold out/); await shot("selling-left")
  await p.goto(`${ORIGIN}${at}`); await p.getByText("1 of 2 sold out").waitFor(); await shot("selling-list-out")
})

it("shows somebody only what they may do for the seller", async () => {
  const at = `/selling/${app(2)}?see=offers`, helper = async (name: string, rights: string) => { const person = board.lobby.person(name); board.back!.sql(holds(2, person.id, name, false, rights)); return board.signIn(person) }
  const looks = await helper("Esi Looks", "offers.see"), writes = await helper("Efua Writes", "offers.edit"), neither = await helper("Yaw Money", "money.see"), text = async (c: Caller, path = at) => (await c.go(path)).text()
  expect(await text(looks)).toContain("Clay cooking pot"); expect(await text(looks)).not.toContain("Make a new offer"); expect(await text(looks, `${at}&offer=${offer}`)).toContain("You may look at the offers here"); expect(await text(looks, `${at}&offer=${offer}`)).not.toMatch(/<form class="people-form"|End it for good/)
  expect(await text(writes)).toContain("Make a new offer"); expect(await text(neither)).not.toContain("Clay cooking pot")
  const save = (c: Caller) => c.call("POST", `/selling/${app(2)}/offers/save`, { offer, revision: row().revision, what: { brand: "Asanka" } })
  expect((await save(looks)).status).toBe(403); expect((await save(neither)).status).toBe(403); expect((await upload(looks, app(2), await picture("#333333"))).status).toBe(403); expect((await save(writes)).status).toBe(200)
})

it("opens nothing to another seller, to strangers or to another website", async () => {
  const hash = board.back!.sql("select value->>0 from catalogue.said where code = 'pictures' order by id desc limit 1")[0]!, at = `/api/selling/${app(2)}/offers/${offer}/pictures/${hash}`, move = { offer, revision: row().revision, to: "end" }
  expect((await ama.go(at)).status).toBe(200)
  for (const c of [kofi, stranger, platform]) {
    expect((await c.go(`/selling/${app(2)}?see=offers&offer=${offer}`)).status).toBe(404); expect((await c.go(at)).status).toBe(404); expect((await upload(c, app(2), await picture("#222222"))).status).toBe(404)
    expect((await c.call("POST", `/selling/${app(2)}/offers/move`, move)).status).toBe(404); expect((await c.call("POST", `/selling/${app(2)}/offers/save`, { offer, revision: move.revision, what: { name: "Mine" } })).status).toBe(404)
  }
  // Through one's own place it is no better, and a place or person in the question counts for nothing.
  expect((await kofi.call("POST", `/selling/${app(3)}/offers/move`, { ...move, place: `plc_${uuid(2)}`, person: { id: "x", name: "Ama Pots" } })).status).toBe(404); expect((await kofi.go(`/api/selling/${app(3)}/offers/${offer}/pictures/${hash}`)).status).toBe(404); expect(await (await kofi.go(`/selling/${app(3)}?see=offers&offer=${offer}`)).text()).toContain("There is no such offer here")
  expect((await upload(null, app(2), await picture("#222222"))).status).toBe(401); expect((await upload(ama, app(2), await picture("#222222"), { origin: "https://evil.test" })).status).toBe(403); expect((await upload(ama, app(2), Buffer.from("<svg onload=alert(1)>"))).status).toBe(400)
  expect((await ama.call("POST", `/selling/${app(2)}/offers/save`, { what: { name: "Pan", pictures: ["f".repeat(64)] } })).status).toBe(400); expect((await ama.call("POST", `/selling/${app(2)}/offers/list`, {})).status).toBe(404); expect(row().state).toBe("live")
})

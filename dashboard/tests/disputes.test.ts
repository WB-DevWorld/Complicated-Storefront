// Disputes with sellers and ratings of them: the shop's server opens the door for a customer, the seller answers, staff decide, each on their own pages.
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import sharp from "sharp"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { KEY, ORIGIN, startDashboard } from "./start"

const id = (kind: string, n: number) => `${kind}_00000000-0000-4000-8000-00000000000${n}`, buyer = "buyer@example.test"
let board: Awaited<ReturnType<typeof startDashboard>>, browser: Browser, seller: Page, staff: Page, boss: Page, app: string, sto: string, host: string
const contexts: BrowserContext[] = [], medusa = createServer((request, answer) => {
  // Only whose email is on an order. The other questions fail, and what was asked for waits, as it would for real.
  const ids = new URL(request.url!, "http://medusa").searchParams.getAll("id[]"); answer.writeHead(ids.length ? 200 : 503, { "content-type": "application/json" }).end(JSON.stringify({ orders: ids.map((x) => ({ id: x, email: buyer })) }))
})
const ask = async (body: object, key = KEY) => { const a = await fetch(`${ORIGIN}/sellers`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ shop: "north", email: buyer, ...("about" in body ? { country: "gh", lang: "en" } : {}), ...body }) }), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const page = async (c: { jar: Map<string, string> }, more: object = {}) => { const x = await browser.newContext(more); contexts.push(x); await x.addCookies([...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); const p = await x.newPage(); p.on("dialog", (d) => void d.accept()); return p }
const picture = async (p: Page, name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }
const open = async (n: number, words = "Two pots are <b>broken</b>") => (await ask({ do: "open", part: id("prt", n), about: "damaged", words })).body.id as string
const sees = (p: Page, words: string) => p.getByText(words).first().waitFor()

beforeAll(async () => {
  await new Promise<void>((done) => medusa.listen(0, "127.0.0.1", done))
  board = await startDashboard({ BACKEND_PARTS: "registry sellers", MEDUSA_URL: `http://127.0.0.1:${(medusa.address() as AddressInfo).port}`, MEDUSA_ADMIN_KEY: "test-only" }, true)
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const platform = await board.signIn(board.owner), ama = board.lobby.person("Ama Pots"), clerk = board.lobby.person("Efua Clerk"), sql = board.back!.sql, north = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs.find((s: { key: string }) => s.key === "north").id
  const role = await platform.call("POST", "/roles/save", { shop: north, name: "Judges", permissions: ["sellers.judge"] }); expect((await platform.call("POST", "/staff", { name: "Efua Clerk", person: clerk.id, shops: [{ shop: north, role: "custom", custom: role.body.id }] })).status).toBe(201)
  // The dashboard hands its shops over by itself.
  await vi.waitFor(() => { [sto, host] = (sql("select id || ' ' || business from registry.stores where key = 'north'")[0] ?? "").split(" ") as [string, string]; if (!host) throw new Error("Nothing was handed over") }, { timeout: 30_000, interval: 300 })
  sql(`update registry.stores set kind = 'marketplace', status = 'open', name = 'The north market' where key = 'north'; insert into registry.businesses (id, name, country) values ('${id("biz", 2)}', 'Ama Pots', 'GH')`)
  sql(`insert into registry.places (id, business, host, store, name, handle, status) values ('${id("plc", 1)}', '${id("biz", 2)}', '${host}', '${sto}', 'Ama Pots', 'ama-pots', 'active')`)
  app = id("app", 1)
  sql(`insert into sellers.stores (store, business, trial) values ('${sto}', '${host}', true)`)
  sql(`insert into sellers.applications (id, store, business, number, status, seller, place, approved_at, name, person, person_name) values ('${app}', '${sto}', '${host}', 1, 'approved', '${id("biz", 2)}', '${id("plc", 1)}', now(), 'Ama Pots', '${ama.id}', 'Ama Pots'); insert into registry.people (business, place, person, name, owner, given_by) values ('${id("biz", 2)}', '${id("plc", 1)}', '${ama.id}', 'Ama Pots', true, 'test')`)
  for (const n of [1, 2, 3, 4]) sql(`insert into parts.orders (id, number, business, store, currency, total, test, placed_at, paid_at) values ('order_${n}', ${100 + n}, '${host}', '${sto}', 'GHS', 12050, true, now(), now()); insert into parts.parts (id, order_id, number, business, host, store, place, currency, placed_at, test, goods, goods_tax, delivery, delivery_tax, state, paid_at, sent_at, delivered_at, return_days) values ('${id("prt", n)}', 'order_${n}', ${100 + n}, '${id("biz", 2)}', '${host}', '${sto}', '${id("plc", 1)}', 'GHS', now(), true, 10000, 0, 2050, 0, 'delivered', now(), now(), now(), 14)`)
  seller = await page(await board.signIn(ama)); staff = await page(await board.signIn(clerk)); boss = await page(platform)
})
afterAll(async () => { for (const c of contexts) await c.close(); await browser?.close(); await board?.stop(); medusa.close() })

it("answers only the shop's server, and only about the customer's own order", async () => {
  expect((await ask({ do: "order", order: "order_1" }, "wrong")).status).toBe(401); expect((await ask({ do: "history" })).status).toBe(400)
  expect((await ask({ do: "order", order: "order_1", email: "else@example.test" })).status).toBe(404); expect((await ask({ do: "open", part: id("prt", 1), about: "damaged", words: "x", email: "else@example.test" })).status).toBe(404)
  expect((await ask({ do: "order", order: "order_1" })).body).toMatchObject({ parts: [{ seller: { name: "Ama Pots", own: false }, mayOpen: true, most: 12050, mayRate: true, disputes: [], rating: null }] })
})

it("takes a dispute from the customer's words over the seller's offer to its end", async () => {
  await seller.goto(`${ORIGIN}/selling/${app}?see=disputes`); await sees(seller, "There are none.")
  // From the page of the place too. Somebody else's place looks like one that doesn't exist.
  expect((await seller.goto(`${ORIGIN}/business/${id("plc", 2)}/disputes`))!.status()).toBe(404)
  await seller.goto(`${ORIGIN}/business/${id("plc", 1)}`); await seller.getByRole("link", { name: "Disputes", exact: true }).click(); await seller.waitForURL((u) => u.href === `${ORIGIN}/selling/${app}?see=disputes`); await sees(seller, "There are none.")
  const dispute = await open(1); expect(dispute).toMatch(/^dsp_/); expect((await ask({ do: "open", part: id("prt", 1), about: "other", words: "x" })).body.error).toContain("open dispute")
  await seller.reload(); await picture(seller, "seller-disputes"); await seller.getByRole("link", { name: "1: It is broken or faulty" }).click(); await sees(seller, "Two pots are <b>broken</b>"); await sees(seller, "GH₵120.50")
  await seller.getByLabel("Offer to pay back, in GHS").fill("200"); await seller.getByRole("button", { name: "Make this offer" }).click(); await sees(seller, "not more than the customer asked for")
  await seller.getByLabel("Offer to pay back, in GHS").fill("60.5"); await seller.getByRole("button", { name: "Make this offer" }).click(); await sees(seller, "Waits for a decision"); await picture(seller, "seller-dispute")
  expect((await ask({ do: "act", dispute, act: "accept", amount: 6050 })).status).toBe(200); await seller.reload(); await sees(seller, "Agreed"); expect(await seller.getByRole("button", { name: "Send" }).count()).toBe(0)
  expect(board.back!.sql(`select goods, why, state from parts.refunds`)).toEqual(["6050|dispute|asked"])
})

it("lets staff decide, both ask the platform again, and the platform end it", async () => {
  const dispute = await open(2), at = `${ORIGIN}/admin/sellers?shop=north&see=disputes`
  await staff.goto(at); await staff.getByRole("link", { name: "2: It is broken" }).click(); await sees(staff, "You can decide after that"); expect(await staff.getByRole("button", { name: "Decide" }).count()).toBe(0)
  await seller.goto(`${ORIGIN}/selling/${app}?see=disputes&dispute=${dispute}`); await seller.getByLabel("The customer and the store read this").fill("They were whole"); await seller.getByRole("button", { name: "Send", exact: true }).click(); await sees(seller, "“They were whole”")
  await staff.reload(); await staff.getByLabel("The customer gets back, in GHS").fill("20"); await staff.getByLabel("Why? Both of them read it.").fill("One was broken"); await picture(staff, "staff-dispute"); await staff.getByRole("button", { name: "Decide" }).click(); await sees(staff, "It was decided. Until it is carried out")
  await seller.reload(); await seller.getByRole("heading", { name: "The store has decided" }).waitFor(); expect(await seller.content()).not.toContain("Efua"); await picture(seller, "seller-decided")
  await seller.getByLabel("Why the decision is wrong").fill("The picture is of another pot"); await seller.getByRole("button", { name: "Ask the platform to look again" }).click(); await sees(seller, "Waits for the platform")
  await staff.reload(); await sees(staff, "The platform decides this."); expect(await staff.getByRole("button", { name: "Decide" }).count()).toBe(0)
  await boss.goto(`${at}&dispute=${dispute}`); await boss.getByLabel("The customer gets back, in GHS").fill("0"); await boss.getByLabel("Why? Both of them read it.").fill("It is another pot"); await boss.getByRole("button", { name: "Decide" }).click(); await boss.getByText("Over", { exact: true }).first().waitFor(); await picture(boss, "platform-dispute")
  // A letter that didn't go out: staff see it, and say that they have told the seller.
  board.back!.sql(`insert into sellers.dispute_letters (key, store, business, dispute, side, what, starts, problem) values ('dispute|x', '${sto}', '${host}', '${dispute}', 'seller', 'final', false, 'no address')`)
  await staff.reload(); await sees(staff, "Not sent: we have no address"); await picture(staff, "staff-letters"); await staff.getByRole("button", { name: "I have told them" }).click(); await sees(staff, "Told in another way")
  const said = (await ask({ do: "order", order: "order_2" })).body.parts[0].disputes[0]; expect(said).toMatchObject({ state: "over", decided_by: "platform", amount: 0 }); expect(JSON.stringify(said)).not.toMatch(/Efua|Ama Pots|Owner/)
  await staff.goto(at); await picture(staff, "staff-disputes")
  // Whoever judges needn't see a seller's papers, nor change what new ones are offered.
  for (const name of ["Sellers", "Terms and settings"]) expect(await staff.locator(".work-picks").getByRole("link", { name, exact: true }).count(), name).toBe(0)
  await staff.goto(`${ORIGIN}/admin/sellers?shop=north&see=terms`); expect(await staff.getByText("Who decides").count()).toBe(0); await staff.goto(`${ORIGIN}/admin/sellers?shop=north&seller=${app}`); expect(await staff.getByText("What they agreed").count() + await staff.getByText("Who works for them").count()).toBe(0)
})

it("shows pictures of what is wrong to the three who need them, drawn again without where they were taken, and to nobody else", async () => {
  // A photo as a phone makes it: turned on its side, with the place in it.
  const photo = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#8a5a3c" } }).withExif({ IFD0: { Make: "Secret phone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "5/1 33/1 0/1" } }).jpeg().toBuffer(), dispute = await open(4), mine = `${ORIGIN}/selling/${app}?see=disputes&dispute=${dispute}`
  expect((await sharp(photo).metadata()).exif?.toString("latin1")).toContain("Secret phone")
  const added = await ask({ do: "picture-add", dispute, data: photo.toString("base64") }); expect(added.status).toBe(200)
  expect((await ask({ do: "picture-add", dispute, data: Buffer.from("<svg/>").toString("base64") })).status).toBe(400); expect((await ask({ do: "picture-add", dispute, data: photo.toString("base64"), email: "else@example.test" })).status).toBe(404)
  const back = Buffer.from((await ask({ do: "picture", dispute, picture: added.body.id })).body.data, "base64"), kept = await sharp(back).metadata(); expect([kept.format, kept.width, kept.exif]).toEqual(["webp", 1600, undefined])

  await seller.goto(mine); await seller.getByAltText("Picture 1, from the customer").waitFor(); expect(await seller.getByRole("button", { name: "Take away" }).count()).toBe(0)
  await seller.getByLabel("Add a picture").setInputFiles({ name: "note.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") }); await sees(seller, "This file is not a picture we can use")
  await seller.getByLabel("Add a picture").setInputFiles({ name: "packed.jpg", mimeType: "image/jpeg", buffer: photo }); const own = seller.getByAltText("Picture 2, from the seller"); await own.scrollIntoViewIfNeeded(); await vi.waitFor(async () => expect(await own.evaluate((x: HTMLImageElement) => x.naturalWidth)).toBe(1600), { timeout: 10_000 }); await picture(seller, "seller-pictures")
  const address = `${ORIGIN}/api/selling/${app}/disputes/${dispute}/pictures/${added.body.id}`, got = await seller.request.get(address); expect(got.headers()).toMatchObject({ "content-type": "image/webp", "x-content-type-options": "nosniff" }); expect(got.headers()["cache-control"]).toContain("no-store")

  // Staff who judge. Staff who don't, strangers and a door left open get nothing.
  await staff.goto(`${ORIGIN}/admin/sellers?shop=north&see=disputes&dispute=${dispute}`); const first = staff.getByAltText("Picture 1, from the customer"); await first.waitFor(); const staffAt = ORIGIN + await first.getAttribute("src"); expect((await staff.request.get(staffAt)).status()).toBe(200); await picture(staff, "staff-pictures")
  const stranger = await page(await board.signIn(board.lobby.person("Yaw Stranger"))), nobody = await browser.newContext(); contexts.push(nobody)
  for (const p of [stranger.request, nobody.request]) for (const a of [address, staffAt]) expect((await p.get(a)).status(), a).toBeGreaterThanOrEqual(401)
  const upload = { headers: { "content-type": "application/octet-stream", origin: ORIGIN, "sec-fetch-site": "same-origin" }, data: photo }; expect((await stranger.request.post(address.replace(/\/pic_.*/, ""), upload)).status()).toBe(404)
  expect((await seller.request.post(address.replace(/\/pic_.*/, ""), { ...upload, headers: { ...upload.headers, origin: "https://evil.test" } })).status()).toBeGreaterThanOrEqual(400)

  await seller.getByRole("button", { name: "Take away" }).click(); await own.waitFor({ state: "detached" })
  await staff.reload(); await staff.getByRole("button", { name: "Delete", exact: true }).click(); await first.waitFor({ state: "detached" }); expect((await seller.request.get(address)).status()).toBe(404)
  await seller.reload(); await sees(seller, "Took a picture away"); expect(board.back!.sql("select count(*) from sellers.dispute_pictures")).toEqual(["0"])
})

it("shows a buyer's words only after staff have read them, and then the seller's answer", async () => {
  expect((await ask({ do: "rate", part: id("prt", 3), stars: 2, words: "Slow, but <i>good</i>" })).status).toBe(200)
  await seller.goto(`${ORIGIN}/selling/${app}?see=ratings`); await sees(seller, "of 5 stars from 1 buyer"); expect(await seller.content()).not.toContain("Slow")
  const read = `${ORIGIN}/admin/sellers?shop=north&see=ratings`; await staff.goto(read); await sees(staff, "Slow, but <i>good</i>"); await picture(staff, "staff-ratings"); await staff.getByRole("button", { name: "Show it" }).click(); await sees(staff, "Everybody can read this.")
  await seller.reload(); await seller.getByLabel("Your answer. Everybody can read it").fill("Call the buyer on 020"); await seller.getByRole("button", { name: "Send" }).click(); await sees(seller, "The store hasn’t read it yet."); await picture(seller, "seller-ratings")
  await staff.reload(); await staff.getByLabel("Don’t show it, because").last().selectOption("private"); await sees(staff, "Not shown: Holds somebody’s private details"); await seller.reload(); await sees(seller, "The store doesn’t show it")
  expect((await ask({ do: "order", order: "order_3" })).body.parts[0].rating).toEqual({ stars: 2, words: "Slow, but <i>good</i>", state: "shown", reason: null, reply: null })
})

it("fits a phone, and gives a stranger nothing", async () => {
  const dispute = board.back!.sql("select id from sellers.disputes order by number")[0]!, stranger = await page(await board.signIn(board.lobby.person("Kofi Stranger")))
  for (const see of ["disputes", `disputes&dispute=${dispute}`, "ratings"]) expect((await stranger.goto(`${ORIGIN}/selling/${app}?see=${see}`))!.status()).toBe(404)
  for (const p of [seller, staff]) await p.setViewportSize({ width: 360, height: 740 })
  for (const [p, path, name] of [[seller, `/selling/${app}?see=disputes`, "phone-disputes"], [seller, `/selling/${app}?see=disputes&dispute=${dispute}`, "phone-dispute"], [seller, `/selling/${app}?see=ratings`, "phone-ratings"], [staff, "/admin/sellers?shop=north&see=disputes", "phone-staff"], [staff, "/admin/sellers?shop=north&see=ratings", "phone-staff-ratings"]] as const) {
    await p.goto(ORIGIN + path); expect(await p.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360); await picture(p, name) }
})

// Referral partners kept by the back end: the same page as with this dashboard's own list, who may change them, and what staff read while the back end is away. Medusa is a pretend one.
import { createHmac, randomUUID } from "node:crypto"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { type FakeOrder, medusaAdmin, SECRET } from "./medusa"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "" }, NOTICES = "test-only-notices-test-only-notices", KEYS = ["MEDUSA_URL", "MEDUSA_ADMIN_KEY", "MEDUSA_NOTICE_KEY"]
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof medusaAdmin>>, platform: Caller, seller: Caller, other: Caller, north: number, south: number, browser: Browser | undefined, n = 0
const DAY = 86_400_000, CODE = "KOFI2345", ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()
const order = (code: string | null, more: Record<string, unknown> = {}): FakeOrder => ({ id: `order_${++n}`, display_id: n, created_at: new Date(Date.now() + 600_000 + n).toISOString(), sales_channel_id: "sc_north", metadata: { storefront: "north", ...(code ? { referral_code: code } : {}) }, status: "pending", is_draft_order: false, email: `buyer${n}@example.test`, currency_code: "ghs", payment_status: "captured", fulfillment_status: "delivered",
  total: 130, item_total: 115, item_tax_total: 15, shipping_total: 15, shipping_tax_total: 0, discount_total: 0, shipping_address: { first_name: "Hidden", last_name: "Buyer" }, payment_collections: [{ captured_amount: 130, refunded_amount: 0 }], ...more })
const add = async (shop: number, permissions: string[]) => {
  const name = `Person ${++n}`, person = board.lobby.person(name), role = await platform.call("POST", "/roles/save", { shop, name: `Role ${n}`, permissions }); expect(role.status).toBe(200)
  expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role: "custom", custom: role.body.id }] })).status).toBe(201)
  return board.signIn(person)
}
const act = (c: Caller, shop: number, body: object) => c.call("POST", `/shops/${shop}/partners`, body)
const page = async (c: Caller, query = "") => (await (await c.go(`/admin/referrals?shop=north${query}`)).text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "")
const words = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ")
/** All that the page says about partners and orders, without when a partner was written down, and without what they earn, which only the back end works out. */
const table = (html: string) => [...html.split(/(?:What they earn|Terms)<\/h2>/)[0]!.matchAll(/<t(?:r|body)[^>]*>.*?<\/tr>/gs)].map((m) => words(m[0]))
const history = async () => (await platform.call("GET", `/history?limit=200&depth=0&where[what][equals]=referrals`)).body.docs.map((l: { who: string; words: string }) => `${l.who}: ${l.words}`) as string[]
/** Medusa tells the back end of each order, as it does on a server. */
async function tell() {
  for (const o of medusa.state.orders) {
    const body = JSON.stringify({ id: randomUUID(), topic: "order.placed", order: { id: o.id } }), time = String(Math.floor(Date.now() / 1000))
    expect((await fetch(`${board.back!.settings.BACKEND_URL}/medusa/notices`, { method: "POST", body, headers: { "content-type": "application/json", "x-medusa-timestamp": time, "x-medusa-signature": createHmac("sha256", NOTICES).update(`${time}.${body}`).digest("base64") } })).status).toBe(204)
  }
  await expect.poll(() => board.kept("select count(*) from platform.jobs where done_at is null"), { timeout: 20_000 }).toEqual(["0"])
}

beforeAll(async () => {
  medusa = await medusaAdmin(); Object.assign(process.env, { MEDUSA_URL: medusa.url, MEDUSA_ADMIN_KEY: SECRET, MEDUSA_NOTICE_KEY: NOTICES })
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  for (const [shop, key] of [[north, "north"], [south, "south"]] as const) expect((await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null }, connection: { salesChannelId: `sc_${key}` }, _status: "published" })).status).toBe(200)
  seller = await add(north, ["referrals.manage", "money.see", "orders.see"]); other = await add(south, ["referrals.manage", "money.see", "orders.see"])
})
afterAll(async () => { await browser?.close(); await board?.stop(); medusa?.stop(); for (const k of KEYS) delete process.env[k] })

it("shows the same page both ways, and moves the partners only when told to", async () => {
  const kofi = { name: "Kofi Partner", code: CODE, email: "Kofi@Example.test", note: "Paid by the month" }, old = { name: "Old Partner", code: "ENDED234", until: ago(5).slice(0, 10) }
  medusa.state.orders = [order(CODE), order(CODE), order(CODE, { payment_status: "not_paid", payment_collections: [{ captured_amount: 0, refunded_amount: 0 }] }), order(CODE, { status: "canceled" }), order(CODE, { payment_status: "refunded" }), order(CODE, { payment_collections: [{ captured_amount: 130, refunded_amount: 20 }] }), order(CODE, { status: "requires_action" }),
    order(CODE, { email: "kofi@example.test", payment_status: "not_paid" }), order(CODE, { created_at: ago(1) }), order("ENDED234"), order("MADEUP22"), order(null), order(CODE, { currency_code: "usd", item_total: 12.5, item_tax_total: 2.5 }), order(CODE, { metadata: { referral_code: CODE } }),
    order(CODE, { sales_channel_id: "sc_south", metadata: { storefront: "south", referral_code: CODE } }), order(CODE, { metadata: { storefront: "south", referral_code: CODE } })]
  expect((await act(seller, north, { do: "make", ...kofi })).status).toBe(409)
  const made = []; for (const x of [kofi, old]) made.push((await seller.call("POST", "/referrers?depth=0", { shop: north, ...x })).body.doc.id)
  const looks = async () => { const all = [await page(seller), await page(seller, "&days=7"), await page(seller, `&code=${CODE}`)]; return { tables: all.map(table), unknown: all.map((h) => /\d+ more orders? ha(?:s a|ve) codes?/.exec(h)?.[0]) } }
  const before = await looks(); expect(before.tables[0]!.length).toBe(3); expect(before.tables[2]!.length).toBeGreaterThan(8); expect(before.unknown[0]).toBe("3 more orders have codes")

  settings.BACKEND_PARTS = "service partners"; await board.nextDay()
  expect((await act(seller, north, { do: "make", ...kofi })).status).toBe(409); expect(await looks()).toEqual(before); expect(board.kept("select count(*) from partners.partners")).toEqual(["0"])
  settings.BACKEND_PARTS = "service partners move"; await board.nextDay(); await tell()
  expect(await looks()).toEqual(before); expect(board.kept("select code, shop, until, note from partners.partners order by code")).toEqual([`ENDED234|north|${old.until}|`, `${CODE}|north||Paid by the month`])
  // Those here stay as they were, so that the next start knows that they were moved.
  expect((await seller.call("DELETE", `/referrers/${made[0]}`)).status).toBe(409); settings.BACKEND_PARTS = "service partners"; await board.nextDay(); expect(await looks()).toEqual(before)
  expect(words(await page(seller))).toContain("Worked out from the 14 orders of this time that the back end has heard of")
  // The old form can't begin a second list, not even for the platform owner.
  expect((await platform.call("POST", "/referrers", { shop: north, name: "Second" })).status).toBe(409); expect(board.sql("select count(*) from referrers")).toEqual(["2"])
})

it("lets only staff with the permission in this shop see and change them", async () => {
  const plain = await add(north, ["referrals.manage"]), orders = await add(north, ["orders.see", "customers.see", "money.see"])
  const html = await page(plain), one = await page(plain, `&code=${CODE}`); expect(html).toContain(CODE); expect(html + one).not.toContain("100.00"); expect(one).not.toMatch(/#\d+</); expect(html + one).not.toMatch(/Hidden|buyer/)
  for (const c of [other, orders]) {
    for (const query of ["", `&code=${CODE}`, `&code=${CODE}&form=1`]) expect(await page(c, query)).not.toContain("Kofi")
    for (const body of [{ do: "make", name: "Mine" }, { do: "change", code: CODE, email: "mine@example.test" }, { do: "remove", code: CODE }]) expect((await act(c, north, body)).status).toBe(403)
  }
  // The code of another shop's partner opens nothing in one's own.
  expect(await act(other, south, { do: "change", code: CODE, name: "Mine" })).toMatchObject({ status: 404, body: { errors: [{ message: "This shop has no partner with this code." }] } })
  expect((await fetch(`${ORIGIN}/api/shops/${north}/partners`, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify({ do: "remove", code: CODE }) })).status).toBe(401)
  expect((await seller.call("POST", `/shops/${north}/partners`, { do: "remove", code: CODE }, { origin: "https://elsewhere.example" })).status).toBe(401)
  expect((await act(seller, north, { do: "history" })).status).toBe(400); expect((await act(seller, north, { do: "make", name: "Again", code: CODE })).body.errors[0].message).toContain("Another partner of this shop has this code")
  expect((await act(seller, north, { do: "change", code: CODE, email: "nobody" })).body.errors[0].message).toBe("This is not an email address")
})

it("is filled in on the dashboard's own page, and each change has its line in the history", async () => {
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await context.addCookies([...seller.jar].map(([name, value]) => ({ name, value, url: ORIGIN })))
  const p = await context.newPage(); await p.goto(`${ORIGIN}/admin/referrals?shop=north`); await p.getByRole("link", { name: "Add a partner" }).click()
  await p.getByLabel("Partner’s name").fill("Esi Partner"); await p.getByLabel("Code").fill("esi2345"); if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/partner-new.png`, fullPage: true })
  await p.getByRole("button", { name: "Add the partner" }).click()
  await p.getByRole("link", { name: "Esi Partner" }).click(); await p.getByRole("link", { name: "Change", exact: true }).click()
  await p.getByLabel("Last day it counts").fill("2026-12-20"); if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/partner-change.png`, fullPage: true })
  await p.getByRole("button", { name: "Save" }).click(); await p.getByText("Ended").waitFor()
  if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/partner.png`, fullPage: true })
  await p.getByRole("link", { name: "Change", exact: true }).click(); await p.getByLabel("Last day it counts").fill(""); await p.getByRole("button", { name: "Save" }).click(); await p.getByText("Counts", { exact: true }).first().waitFor()
  p.on("dialog", (d) => void d.accept()); await p.getByRole("link", { name: "Change", exact: true }).click(); await p.getByRole("button", { name: "Delete the partner" }).click(); await p.getByRole("link", { name: "Add a partner" }).waitFor()
  expect(await page(seller)).not.toContain("Esi")
  const lines = await history(), esi = lines.filter((l) => l.includes("ESI2345")); expect(esi.every((l) => /^Person \d+: /.test(l))).toBe(true)
  expect(esi.map((l) => l.replace(/^.*?: /, "")).sort()).toEqual(["Deleted the referral code ESI2345", "Made the referral code ESI2345", "Set 2026-12-20 as the last day of the referral code ESI2345", "Took the last day off the referral code ESI2345"])
  expect(JSON.stringify(lines)).not.toMatch(/Kofi Partner|Esi Partner|example/); expect(board.kept("select count(*) from partners.history")).toEqual(["0"])
})

it("gives the shop's own copy with them, and says so while the back end is away", async () => {
  const copy = () => platform.go(`/api/shops/${north}/export`)
  expect((await (await copy()).json()).referralPartners).toMatchObject([{ code: "ENDED234", until: ago(5).slice(0, 10) }, { code: CODE, name: "Kofi Partner", email: "Kofi@Example.test", until: null, note: "Paid by the month" }])
  // Without Medusa nobody can tell which orders are a partner's own, so no number is shown.
  medusa.state.mode = "off"; expect(words(await page(seller))).toContain("can't be reached right now"); expect(await page(seller)).not.toContain(CODE); medusa.state.mode = "good"
  await board.back!.away()
  for (const query of ["", `&code=${CODE}`, "&form=1"]) { const html = words(await page(seller, query)); expect(html).toContain("The referral partners can't be reached right now"); expect(html).not.toContain("No partners yet") }
  expect((await act(seller, north, { do: "change", code: CODE, name: "New" })).status).toBe(503); expect((await copy()).status).toBe(503); expect((await seller.go("/admin")).status).toBe(200)
  await board.back!.starts(); expect(await page(seller)).toContain("Kofi Partner")
})

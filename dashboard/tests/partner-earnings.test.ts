// What referral partners earn: terms, approval and handing on, on the dashboard's own page, and who may do it. The back end is the built one, Medusa a pretend one.
import { createHmac, randomUUID } from "node:crypto"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { type FakeOrder, medusaAdmin, SECRET } from "./medusa"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "service partners" }, NOTICES = "test-only-notices-test-only-notices", KEYS = ["MEDUSA_URL", "MEDUSA_ADMIN_KEY", "MEDUSA_NOTICE_KEY"]
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof medusaAdmin>>, platform: Caller, boss: Caller, marketing: Caller, plain: Caller, other: Caller, north: number, south: number, browser: Browser | undefined, n = 0
const DAY = 86_400_000, CODE = "KOFI2345", ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()
const order = (days: number, more: Record<string, unknown> = {}): FakeOrder => ({ id: `order_${++n}`, display_id: n, created_at: ago(days), sales_channel_id: "sc_north", metadata: { storefront: "north", referral_code: CODE }, status: "pending", is_draft_order: false, email: `buyer${n}@example.test`, currency_code: "ghs", payment_status: "captured", fulfillment_status: "delivered",
  total: 130, item_total: 115, item_tax_total: 15, shipping_total: 15, shipping_tax_total: 0, discount_total: 0, shipping_address: { first_name: "Hidden", last_name: "Buyer" }, payment_collections: [{ captured_amount: 130, refunded_amount: 0 }], ...more })
const add = async (shop: number, permissions: string[]) => {
  const name = `Person ${++n}`, person = board.lobby.person(name), role = await platform.call("POST", "/roles/save", { shop, name: `Role ${n}`, permissions }); expect(role.status).toBe(200)
  expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role: "custom", custom: role.body.id }] })).status).toBe(201)
  return board.signIn(person)
}
const act = (c: Caller, shop: number, body: object) => c.call("POST", `/shops/${shop}/partners`, body)
const page = async (c: Caller, query = "") => (await (await c.go(`/admin/referrals?shop=north${query}`)).text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replaceAll("\u00a0", " ").replace(/\s+/g, " ")
async function tell(...some: FakeOrder[]) {
  for (const o of some) {
    const body = JSON.stringify({ id: randomUUID(), topic: "order.updated", order: { id: o.id } }), time = String(Math.floor(Date.now() / 1000))
    expect((await fetch(`${board.back!.settings.BACKEND_URL}/medusa/notices`, { method: "POST", body, headers: { "content-type": "application/json", "x-medusa-timestamp": time, "x-medusa-signature": createHmac("sha256", NOTICES).update(`${time}.${body}`).digest("base64") } })).status).toBe(204)
  }
  for (let i = 0; board.kept("select count(*) from platform.jobs where done_at is null")[0] !== "0"; i++) { if (i > 100) throw new Error("The back end didn't read every order"); await new Promise((r) => setTimeout(r, 200)) }
}

beforeAll(async () => {
  medusa = await medusaAdmin(); Object.assign(process.env, { MEDUSA_URL: medusa.url, MEDUSA_ADMIN_KEY: SECRET, MEDUSA_NOTICE_KEY: NOTICES })
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  for (const [shop, key] of [[north, "north"], [south, "south"]] as const) expect((await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null }, connection: { salesChannelId: `sc_${key}` }, _status: "published" })).status).toBe(200)
  boss = await add(north, ["referrals.manage", "referrals.approve"]); marketing = await add(north, ["referrals.manage"]); plain = await add(north, ["orders.see", "money.see", "reports.see"]); other = await add(south, ["referrals.manage", "referrals.approve"])
  expect((await act(marketing, north, { do: "make", name: "Kofi Partner", code: CODE, email: "kofi@example.test" })).status).toBe(200)
  board.kept(`update partners.partners set created_at = '${ago(60)}'`)
  medusa.state.orders = [order(30), order(30), order(30, { payment_collections: [{ captured_amount: 130, refunded_amount: 65 }] }), order(30, { email: "kofi@example.test" }), order(2)]; await tell(...medusa.state.orders)
  board.kept("insert into sales.look (orders_until, payments_until, complete_until) values (now(), now(), now())")
})
afterAll(async () => { await browser?.close(); await board?.stop(); medusa?.stop(); for (const k of KEYS) delete process.env[k] })

it("is done step by step on the partner's page", async () => {
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await context.addCookies([...boss.jar].map(([name, value]) => ({ name, value, url: ORIGIN })))
  const p = await context.newPage(); p.setDefaultTimeout(8000); const picture = async (name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }) }; p.on("dialog", (d) => void d.accept())
  await p.goto(`${ORIGIN}/admin/referrals?shop=north&code=${CODE}`); await p.getByText("None yet, so no order earns anything.").waitFor()
  await p.getByLabel("Percentage").fill("7,5"); await p.getByLabel("Days to wait").fill("14"); await p.getByLabel("For orders from").fill(ago(50).slice(0, 10)); await p.getByRole("button", { name: "Set these terms" }).click()
  await p.getByText("Write the percentage in digits").waitFor(); await p.getByLabel("Percentage").fill("7.5"); await p.getByRole("button", { name: "Set these terms" }).click()
  await p.getByRole("button", { name: "Approve the 2 that are ready" }).waitFor(); await picture("earnings-ready")
  // 7.5% of 100.00 twice. Those that need a look stay.
  await p.getByRole("button", { name: "Approve the 2 that are ready" }).click(); await p.getByLabel("ERPNext’s number for").waitFor(); expect(await page(boss, `&code=${CODE}`)).toMatch(/GHS 15\.00|GH₵ ?15\.00/)
  await p.getByRole("button", { name: "Earns nothing" }).first().click(); await expect.poll(() => p.getByRole("button", { name: "Earns nothing" }).count()).toBe(1)
  await p.getByRole("button", { name: "Approve", exact: true }).click(); await p.getByText("from 3 lines").waitFor()
  await p.getByLabel("ERPNext’s number for").fill("ACC-PINV-1"); await picture("earnings-hand-on"); await p.getByRole("button", { name: "Handed on to ERPNext" }).click(); await p.getByRole("rowheader", { name: "ACC-PINV-1" }).waitFor(); await picture("earnings-done")
  expect(board.kept("select currency, amount, reference from partners.handed")).toEqual(["GHS|1875|ACC-PINV-1"]); expect(board.kept("select decision, count(*) from partners.lines group by decision order by decision")).toEqual(["counts|2", "left|1", "look|1"])
  await p.setViewportSize({ width: 390, height: 844 }); await p.reload(); expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await picture("earnings-phone")
  const lines = (await platform.call("GET", "/history?limit=200&depth=0&where[what][equals]=referrals")).body.docs.map((l: { words: string }) => l.words)
  expect(lines).toEqual(expect.arrayContaining([`Set 7.5% after 14 days for the referral code ${CODE}, for orders from ${ago(50).slice(0, 10)}`, `Approved what 2 orders earned the referral code ${CODE}`, `Decided that 1 order earns the referral code ${CODE} nothing`, `Handed on to ERPNext what was approved for the referral code ${CODE}, as ACC-PINV-1`]))
  expect(JSON.stringify(lines)).not.toMatch(/Kofi Partner|example|18\.75/)
})

it("shows what came back, and pays nothing out before that is approved", async () => {
  const o = medusa.state.orders[0]!; Object.assign(o, { payment_status: "refunded", payment_collections: [{ captured_amount: 130, refunded_amount: 130 }] }); await tell(o)
  const html = await page(boss, `&code=${CODE}`); expect(html).toContain("Changed since it was approved"); expect(html).toContain("Approve the change"); expect(html).toMatch(/-GH₵ ?7\.50|-GHS 7\.50|GH₵ ?-7\.50/)
  expect((await act(boss, north, { do: "decide", code: CODE, items: [{ order: o.id, state: "change", step: 2, base: -10000, rate: 750, amount: -750, do: "approve" }] })).status).toBe(200)
  expect(await page(boss, `&code=${CODE}`)).toContain("It is taken off what comes next"); expect(await page(boss)).toContain("7.5% after 14 days")
})

it("lets somebody look after partners without seeing an amount or approving one", async () => {
  const items = [{ order: "order_1", state: "ready", step: 1, base: 1, rate: 1, amount: 1, do: "approve" }], html = await page(marketing, `&code=${CODE}`) + await page(marketing)
  expect(html).toContain("Percentage"); expect(html).toContain("Still waiting"); expect(html).not.toMatch(/#\d+ |7\.50|18\.75|100\.00|ACC-PINV|Approved, not in ERPNext/)
  for (const c of [marketing, plain, other]) for (const body of [{ do: "decide", code: CODE, items }, { do: "hand-on", code: CODE, currency: "GHS", amount: 1, upTo: "1", reference: "ACC-9" }]) expect((await act(c, north, body)).status).toBe(403)
  for (const c of [plain, other]) { expect((await act(c, north, { do: "terms", code: CODE, rate: "50", waitingDays: "1", from: "2026-01-01" })).status).toBe(403); expect(await page(c, `&code=${CODE}`)).not.toContain("Kofi") }
  // Another shop's code opens nothing in one's own.
  expect((await act(other, south, { do: "terms", code: CODE, rate: "50", waitingDays: "1", from: "2026-01-01" })).status).toBe(404)
  expect((await act(boss, north, { do: "remove", code: CODE })).body.errors[0].message).toContain("Choose a last day to stop them")
  expect((await act(boss, north, { do: "hand-on", code: CODE, reference: "?" })).status).toBe(400)
})

it("somebody who only approves sees the page and can't change a partner", async () => {
  const only = await add(north, ["referrals.approve"]); expect(await page(only, `&code=${CODE}`)).toContain("To decide"); expect(await page(only, `&code=${CODE}`)).not.toContain("Set new terms")
  expect((await act(only, north, { do: "terms", code: CODE, rate: "50", waitingDays: "1", from: "2027-01-01" })).status).toBe(403)
})

it("earns nobody anything while the dashboard keeps the partners itself", async () => {
  settings.BACKEND_PARTS = "service"; await board.nextDay()
  expect(await page(boss)).toContain("This page works out no reward"); expect(await page(boss)).not.toContain("What they earn"); expect((await act(boss, north, { do: "decide", code: CODE, items: [] })).status).toBe(409)
})

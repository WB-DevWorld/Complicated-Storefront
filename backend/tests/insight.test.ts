import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { Reports } from "../src/insight/index.js"
import { type Entry, Spending } from "../src/marketing/index.js"
import { shareOf } from "../src/marketing/days.js"
import { Database, Events } from "../src/platform/index.js"
import { orderOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, spending: Spending, reports: Reports
beforeAll(async () => { on = await startBackend(); spending = on.app.get(Spending); reports = on.app.get(Reports) })
afterAll(() => on.stop())
const entry = (more: Partial<Entry> = {}): Entry => ({ id: randomUUID(), channel: "sc_one", source: "Facebook", medium: null, name: "Paint Week", firstDay: "2026-12-01", lastDay: "2026-12-31", currency: "GHS", amount: 31000, by: "staff_7", ...more })
const december = (channel = "sc_one") => spending.spentIn(channel, "2026-12-01", "2027-01-01")

it("spreads an entry over its days, and loses no unit between two periods", () => {
  const e = { amount: 1000, firstDay: "2026-12-30", lastDay: "2027-01-05" }
  const parts = [shareOf(e, "2026-12-01", "2027-01-01"), shareOf(e, "2027-01-01", "2027-02-01")]
  expect(parts).toEqual([285, 715])
  expect(shareOf(e, "2027-01-06", "2027-02-01")).toBe(0); expect(shareOf(e, "2026-12-01", "2026-12-30")).toBe(0)
})

it("keeps what was spent once, spelled as on an order, and never changes it", async () => {
  const e = entry({ channel: "sc_two" })
  await spending.write(e); await spending.write(e)
  expect(await december("sc_two")).toEqual([{ source: "facebook", medium: null, name: "paint_week", currency: "GHS", amount: 31000 }])
  await expect(spending.write({ ...e, amount: 1 })).rejects.toThrow("something else")
  expect(await spending.takeBack("sc_one", e.id, "staff_8")).toBe(false)
  expect(await spending.takeBack("sc_two", e.id, "staff_8")).toBe(true); expect(await spending.takeBack("sc_two", e.id, "staff_9")).toBe(false)
  expect(await december("sc_two")).toEqual([])
  const { rows } = await on.app.get(Database).pool.query("select written_by, taken_back_by from marketing.spending where id = $1", [e.id])
  expect(rows).toEqual([{ written_by: "staff_7", taken_back_by: "staff_8" }])
})

it("refuses parts of a unit, a person in a campaign's name, and days the wrong way round", async () => {
  for (const wrong of [{ amount: 1.5 }, { amount: -1 }, { name: "ama@example.test" }, { name: "0200000000" }, { source: "" }, { currency: "ghs" }, { firstDay: "2027-01-01" }, { firstDay: "2025-01-01" }]) await expect(spending.write(entry(wrong)), JSON.stringify(wrong)).rejects.toThrow()
})

it("reports what orders generated and what a campaign is credited with, and claims no profit without costs", async () => {
  const marked = { storefront: "north", campaign_source: "facebook", campaign_name: "paint_week", campaign_at: "2026-12-19T09:00:00.000Z" }
  on.medusa.orders.set("order_1", orderOf("order_1", { metadata: marked })); on.medusa.orders.set("order_2", orderOf("order_2", { metadata: { storefront: "north" } }))
  on.medusa.orders.set("order_3", orderOf("order_3", { metadata: marked, currency_code: "usd" })); on.medusa.orders.set("order_4", orderOf("order_4", { sales_channel_id: "sc_other" }))
  for (const id of ["order_1", "order_2", "order_3", "order_4"]) await on.notice("order.placed", id)
  const events = on.app.get(Events); while (await events.runOne());
  await spending.write(entry())
  const [ghs, usd, ...none] = await reports.profit("sc_one", "2026-12-01", "2027-01-01")
  expect(none).toEqual([])
  // 75.00 of goods and 20.50 of delivery each, without tax.
  expect(ghs).toMatchObject({ currency: "GHS", generated: 19100, attributed: 9550, spent: 31000, beforeMarketing: null, profit: null, orders: { counted: 2, perhapsTest: 2 }, missing: { goods: 2, payment: 2, packing: 2, delivery: 2, commission: 2 } })
  expect(ghs!.lines.find((l) => l.credit.kind === "campaign")).toMatchObject({ credit: { source: "facebook", medium: null, name: "paint_week" }, orders: 1, generated: 9550, spent: 31000, spentPerOrder: 31000 })
  // Nobody wrote down what it cost in dollars.
  expect(usd).toMatchObject({ currency: "USD", generated: 9550, spent: null, missing: { spent: 1 } })
  expect(await reports.profit("sc_one", "2025-12-01", "2026-01-01")).toEqual([])
})

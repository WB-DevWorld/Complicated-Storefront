// Medusa checks the stock line by line, so two lines of one variant could sell more than there is (20 of each here).
import { afterAll, afterEach, beforeAll, expect, it } from "vitest"
import { startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop() })
afterAll(() => shop?.stop())

const page = "/shop/gh/en", stay = { accept: "application/json" }, STOCK = 20
const address = { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
type Go = ReturnType<typeof visitor>
type Kept = { id: string; lines: { id: string; variant: string; quantity: number; metadata?: object }[]; sessions: object[] }
/** The newest basket, as Medusa has it. */
const kept = () => [...shop.back.state.carts.values()].at(-1) as Kept
const lines = () => kept().lines.map((l) => [l.variant, l.quantity])
const one = (go: Go, quantity: number, more: object = {}, headers = {}) => go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: String(quantity), ...more }, headers)
/** The same field twice, which no page of ours sends. */
const twice = (go: Go, fields: string[][]) => go(`${page}/basket/add`, fields)
/** A basket as none of our pages makes it: two lines of one variant, kept apart by metadata. */
const spoil = (first: number, second: number) => { kept().lines = [{ id: "line_1", variant: "variant_1", quantity: first }, { id: "line_2", variant: "variant_1", quantity: second, metadata: { note: "x" } }] }
const start = (go: Go, total: number) => go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: String(total) })

// Whatever a test did: no line that we sent carried metadata, and no basket was made with a variant twice.
afterEach(() => {
  for (const { path, body, method } of shop.back.state.calls) {
    if (method !== "POST") continue
    if (path.includes("/line-items")) expect(Object.keys(body).filter((k) => !["variant_id", "quantity"].includes(k))).toEqual([])
    if (path !== "/store/carts") continue
    const items = (body.items ?? []) as { variant_id: string }[]
    expect(items.flatMap((i) => Object.keys(i)).filter((k) => !["variant_id", "quantity"].includes(k))).toEqual([])
    expect(new Set(items.map((i) => i.variant_id)).size).toBe(items.length)
  }
})

it("joins what the button, the list, Buy Now and the size table add", async () => {
  const go = visitor()
  await one(go, 2); await one(go, 1, {}, stay); await one(go, 1, { now: "1" }); await go(`${page}/basket/add`, { "q.variant_1": "2", "q.variant_2": "1" })
  expect(lines()).toEqual([["variant_1", 6], ["variant_2", 1]])
  expect((await one(go, STOCK - 5)).to).toContain("error=stock"); expect(lines()).toEqual([["variant_1", 6], ["variant_2", 1]])
})

it("joins a size that a request made by hand names twice, and checks both quantities together", async () => {
  const go = visitor()
  await twice(go, [["q.variant_1", "3"], ["q.variant_1", "2"]]); expect(lines()).toEqual([["variant_1", 5]])
  const before = shop.back.state.carts.size, { to } = await twice(visitor(), [["q.variant_1", "12"], ["q.variant_1", "12"], ["handle", "paint"]])
  // Refused at the first press, there is no basket at all.
  expect(to).toContain("error=stock"); expect(shop.back.state.carts.size).toBe(before)
  // The browser has no say about metadata.
  await one(go, 1, { metadata: "x", "metadata[note]": "x" }); await one(go, 1, { metadata: "y" })
  expect([...shop.back.state.carts.values()].some((c: Kept) => c.lines.some((l) => l.quantity === 7 && !l.metadata))).toBe(true)
})

it("has Medusa write the taxes anew when adding more of a line mixed them up, and asks nothing more when they are right", async () => {
  const go = visitor(), { state } = shop.back, anew = () => state.calls.filter((c) => c.method === "POST" && c.path === `/store/carts/${kept().id}` && c.body.region_id).length
  state.mixes = true
  try {
    await one(go, 1); expect(anew()).toBe(0)
    await one(go, 1); expect(anew()).toBe(1)
    await one(go, 1, {}, stay); expect(anew()).toBe(2)
    expect(lines()).toEqual([["variant_1", 3]]); expect(kept().lines).toEqual([expect.not.objectContaining({ mixed: true })])
    state.mixes = false
    await one(go, 1); expect(anew()).toBe(2)
  } finally { state.mixes = false }
})

it("joins them in a long list too", async () => {
  const go = visitor(); await one(go, 2)
  await twice(go, [...[1, 2, 3, 4, 5].map((n) => [`q.variant_${n}`, "1"]), ["q.variant_1", "4"]])
  expect(lines()).toEqual([["variant_1", 7], ["variant_2", 1], ["variant_3", 1], ["variant_4", 1], ["variant_5", 1]])
  expect((await twice(go, [...[1, 2, 3, 4, 5].map((n) => [`q.variant_${n}`, "1"]), ["q.variant_1", "13"]])).to).toContain("error=stock")
  expect(lines()[0]).toEqual(["variant_1", 7])
})

it("makes one line again of two, whatever the customer does next", async () => {
  for (const next of [
    (go: Go) => one(go, 1),
    (go: Go) => go(`${page}/basket/update`, { line: "line_1", quantity: "4" }),
    (go: Go) => go(`${page}/checkout/save-address`, address),
    (go: Go) => go(`${page}/checkout/save-delivery`, { option: "so_1" }),
  ]) {
    const go = visitor(); await one(go, 1); await go(`${page}/checkout/save-address`, address); spoil(3, 2)
    const before = kept().id; await next(go)
    expect(kept().id).not.toBe(before); expect(kept().lines).toHaveLength(1); expect(kept().lines[0]!.quantity).toBeGreaterThanOrEqual(4)
  }
})

it("takes no payment for two lines that are more than the stock together", async () => {
  const go = visitor(); await one(go, 1); await go(`${page}/checkout/save-address`, address); await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  await start(go, 170); expect(kept().sessions).toHaveLength(1)
  // Also when the payment page of the same basket is open already.
  spoil(15, 15); const total = 15 * 110 * 2 + 50
  const sent = kept(), as = JSON.stringify([sent.lines, sent.sessions]), before = shop.back.state.calls.length
  const { to } = await start(go, total)
  expect(to).toContain(page); expect(to).toContain("error="); expect(kept().sessions).toEqual([]); expect(kept().lines).toEqual([])
  // The basket that was sent to be paid stays as it is: Medusa would drop its payment, and money paid on the open page would belong to no order.
  expect(kept().id).not.toBe(sent.id); expect(JSON.stringify([sent.lines, sent.sessions])).toBe(as)
  expect(shop.back.state.calls.slice(before).filter((c) => c.method !== "GET" && c.path.includes(sent.id) && !c.path.endsWith("/complete"))).toEqual([])
})

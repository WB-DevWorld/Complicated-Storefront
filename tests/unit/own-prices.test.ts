// A business customer's own prices, with the answers CETECH Medusa's January release gives. With its real code: tests/real/account.test.ts.
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import list from "../../config/test.json"
import { ownPrices } from "@/auth/trade"
import { storefrontSchema } from "@/lib/config"
import type { Product, Region } from "@/lib/medusa"

vi.mock("@/auth/session", () => ({ session: async () => ({ state: "active", person: {} }) }))
vi.mock("@/auth/customer", () => ({ hasCustomers: () => true, asKnownCustomer: (_: unknown, __: unknown, work: (token: string) => unknown) => work("her-token") }))
const shop = storefrontSchema.parse(list[0]), region = { id: "reg_gh", currency_code: "ghs" } as Region
const money = (amount: number) => ({ calculated_amount: amount, currency_code: "ghs" })
const everybodys = [{ amount: 95, currency_code: "ghs", min_quantity: 10, max_quantity: null, price_list_id: null, rules_count: 0 }]
const goods = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `prod_${i}`, variants: [{ id: `variant_${i}`, calculated_price: money(100), prices: everybodys }] })) as unknown as Product[]

/** What this Medusa says: her groups, her price for one, and her steps (a number is a refusal). */
let says: { groups: object[] | number; one: number; steps: object[] | number }, asked: URL[]
beforeEach(() => {
  vi.stubEnv(shop.medusa.urlEnv, "http://medusa.test"); vi.stubEnv(shop.medusa.publishableKeyEnv, "pk"); vi.spyOn(console, "error").mockImplementation(() => {}); asked = []
  vi.stubGlobal("fetch", async (to: string | URL, init: { headers: HeadersInit }) => {
    const url = new URL(to), give = (x: unknown) => typeof x === "number" ? new Response("{}", { status: x }) : Response.json(x); asked.push(url)
    expect(JSON.stringify([...new Headers(init.headers)])).toContain("her-token")
    if (url.pathname === "/store/customers/me/groups") return give(typeof says.groups === "number" ? says.groups : { groups: says.groups })
    if (url.pathname === "/store/quantity-prices") return give(typeof says.steps === "number" ? says.steps : { currency_code: "ghs", products: url.searchParams.get("ids")!.split(",").map((id) => ({ id, variants: [{ id: id.replace("prod", "variant"), prices: says.steps }] })) })
    return give({ products: goods(45).map((p) => ({ id: p.id, variants: p.variants.map((v) => ({ id: v.id, calculated_price: money(says.one) })) })) })
  })
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
const first = async () => (await ownPrices(shop, region, goods(1)))[0]!.variants[0]!
const steps = [{ min_quantity: 5, max_quantity: null, amount: 80 }]

it("lays a business's own price and quantity prices over everybody's, twenty products in one question", async () => {
  says = { groups: [{ name: "Trade" }], one: 90, steps }
  const mine = goods(45), got = await ownPrices(shop, region, mine), v = got[44]!.variants[0]!
  expect(v).toMatchObject({ calculated_price: { calculated_amount: 90 }, public_amount: 100, own_steps: true, prices: [{ min_quantity: 5, amount: 80, currency_code: "ghs", price_list_id: null, rules_count: 0 }] })
  expect(asked.filter((u) => u.pathname === "/store/quantity-prices").map((u) => u.searchParams.get("ids")!.split(",").length)).toEqual([20, 20, 5])
  expect(mine).toEqual(goods(45)) // The kept answer is everybody's.
})
it("shows own quantity prices also where one costs the same", async () => {
  says = { groups: [{ name: "Trade" }], one: 100, steps }; const v = await first()
  expect(v.prices).toMatchObject([{ min_quantity: 5, amount: 80 }]); expect(v.own_steps).toBe(true); expect(v).not.toHaveProperty("public_amount")
})
it("asks for no quantity prices without a group, and leaves everybody's", async () => {
  says = { groups: [], one: 100, steps }; expect((await first()).prices).toEqual(everybodys); expect(asked.some((u) => u.pathname === "/store/quantity-prices")).toBe(false)
})
it("shows none rather than everybody's when Medusa can't tell a business its own", async () => {
  for (const [groups, own] of [[404, steps], [[{ name: "Trade" }], 500], [503, steps]] as const) {
    says = { groups: groups as object[] | number, one: 90, steps: own as object[] | number }; const v = await first()
    expect(v.calculated_price?.calculated_amount).toBe(90); expect(v.prices).toEqual([]); expect(v).not.toHaveProperty("own_steps")
  }
})

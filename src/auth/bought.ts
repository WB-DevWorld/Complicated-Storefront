import { createHmac } from "node:crypto"
import { secret, type Storefront } from "@/lib/config"
import { type Bought, boughtIn, customerOrders } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { read } from "@/lib/session"
import { asKnownCustomer, hasCustomers, mayDo } from "./customer"
import { session } from "./session"

/**
 * Whether this visitor bought a product here, for the reviews. Medusa's orders decide it: those of
 * the signed-in customer, or the order this browser made without an account. What somebody types
 * never counts. Only fingerprints leave this file, so no person and no order can be read from a review.
 */
const DAY = 86_400_000
/** Medusa isn't told about every delivery yet. Without that word, a paid order counts after this many days. */
const DAYS = 5
export type Buyer =
  | { state: "may"; by: string; proof: string }
  | { state: "early"; from: Date }
  | { state: "unpaid" } | { state: "none"; signedIn: boolean } | { state: "unknown" }

const delivered = ["delivered", "partially_delivered"], paid = ["captured", "partially_refunded"]
/** What the orders with this product say together: the best answer wins. */
export function judge(orders: Bought[], product: string, now = Date.now()): { state: "may"; order: string } | { state: "early"; from: Date } | { state: "unpaid" } | null {
  const found = orders.filter((o) => o.fulfillment_status !== "canceled" && o.payment_status !== "canceled" && o.items.some((i) => i.product_id === product))
  const ready = (o: Bought) => Date.parse(o.created_at) + DAYS * DAY
  const good = found.find((o) => delivered.includes(o.fulfillment_status ?? "") || (paid.includes(o.payment_status ?? "") && ready(o) <= now))
  if (good) return { state: "may", order: good.id }
  const soon = found.filter((o) => paid.includes(o.payment_status ?? "")).map(ready).sort((a, b) => a - b)[0]
  return soon ? { state: "early", from: new Date(soon) } : found.length ? { state: "unpaid" } : null
}
const print = (shop: Storefront, ...what: string[]) => createHmac("sha256", secret("SESSION_SECRET")).update(["review", shop.id, ...what].join("|")).digest("base64url")

/** Every order of the customer in this shop. */
async function theirs(shop: Storefront, token: string) {
  const all: Bought[] = []
  for (let offset = 0; ; offset += 100) {
    const { orders, count } = await customerOrders(shop, token, { limit: 100, offset })
    all.push(...orders.filter((o) => o.metadata?.storefront === shop.id))
    if (!orders.length || offset + orders.length >= count) return all
  }
}

export async function buyerOf({ shop, country }: ReturnType<typeof place>, product: string): Promise<Buyer> {
  const s = hasCustomers(shop) ? await session(shop) : { state: "signed-out" as const }
  let failed = s.state !== "active" && s.state !== "signed-out"
  const seen: { orders: Bought[]; who?: string }[] = []
  try {
    if (s.state === "active") seen.push({ who: s.person.id, orders: !(await mayDo(shop, s.person, "review")) ? [] : await asKnownCustomer(shop, s.person, async (token) => (token ? theirs(shop, token) : [])) })
  } catch { failed = true }
  try {
    const id = await read(shop, "order", country), order = id && (await boughtIn(shop, id))
    if (order) seen.push({ orders: [order] })
  } catch { failed = true }
  const said = seen.flatMap(({ orders, who }) => { const verdict = judge(orders, product); return verdict ? [{ ...verdict, who }] : [] })
  for (const v of said) if (v.state === "may") return { state: "may", by: print(shop, ...(v.who ? ["person", v.who] : ["order", v.order]), product), proof: print(shop, "line", v.order, product) }
  // Something could not be asked, so "you did not buy this" might be wrong.
  if (failed) return { state: "unknown" }
  const early = said.find((v) => v.state === "early"), unpaid = said.find((v) => v.state === "unpaid")
  return early ?? unpaid ?? { state: "none", signedIn: s.state === "active" }
}

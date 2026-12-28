import type { z } from "zod"
import { type Ask, ASKS, type Seen, seenShape } from "@/settings/order-parts"
import type { Storefront } from "./config"
import type { Line, PastOrder } from "./medusa"
import { soldEach } from "./sold-by"

/**
 * An order in a shop where several businesses sell, seller by seller. Our back end knows each seller's parcels and returns,
 * and is asked through the dashboard. When it doesn't answer, the page still says whose the goods are and how far they
 * are, from Medusa alone. A shop with one seller never asks, and its pages have none of this.
 */
const LOOK = 1_500, SEND = 5_000, SILENCE = 15_000
let quietUntil = 0
const settings = () => ({ url: process.env.SETTINGS_URL, key: process.env.SETTINGS_KEY })

/** `known`: from the back end, with parcels and returns. Left out, all we have is what Medusa says. */
export type Part = { seller: string | null; items: Line[]; state?: Seen["state"] | "packed"; known?: Seen }

async function ask(what: Ask, body: z.input<(typeof ASKS)[Ask]>, patience: number): Promise<{ status: number; body: unknown }> {
  const { url, key } = settings()
  if (!url || !key) return { status: 404, body: null }
  const answer = await fetch(new URL(`/order-parts/${what}`, url), { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(patience), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(ASKS[what].parse(body)) })
  // 404: this dashboard has no back end for it. 409: refused.
  if (!answer.ok && answer.status !== 404 && answer.status !== 409) throw new Error(`the dashboard answered ${answer.status} to ${what}`)
  return { status: answer.status, body: answer.ok ? await answer.json() : null }
}

/** Who sells each line, for the order in short. */
export const sellersOf = (parts: Part[], other: string) => new Map(parts.flatMap((p) => p.items.map((i) => [i.id, p.seller ?? other] as const)))

type Shown = Pick<PastOrder, "id" | "items" | "currency_code" | "fulfillment_status">
/** Null in a shop with one seller. */
export async function partsOf(shop: Storefront, o: Shown): Promise<Part[] | null> {
  if (!shop.marketplace) return null
  const seen = await look(shop, o.id), item = (line: string) => o.items.find((i) => i.id === line)
  // Only when it speaks of every line. An order it couldn't divide is shown as Medusa has it.
  if (seen && o.items.every((i) => seen.some((p) => p.lines.some((l) => l.line === i.id)))) return seen.map((p) => ({ seller: p.seller, state: p.state, known: p, items: p.lines.flatMap((l) => item(l.line) ?? []) }))
  const by = await soldEach(shop, o)
  return [...Map.groupBy([...o.items].sort((a, b) => (a.id < b.id ? -1 : 1)), (i) => by.get(i.id) ?? null)].map(([seller, items]) => ({ seller, items, state: stateOf(o, items) }))
}
/** Nothing is said of goods that nobody has packed: Medusa may hear late of a parcel that left. */
export function stateOf(o: Pick<Shown, "fulfillment_status">, items: Line[]): Part["state"] {
  if (o.fulfillment_status === "canceled") return "cancelled"
  const all = (what: "delivered_quantity" | "fulfilled_quantity") => items.every((i) => (i.detail?.[what] ?? 0) >= i.quantity)
  return all("delivered_quantity") ? "delivered" : all("fulfilled_quantity") ? "packed" : undefined
}
async function look(shop: Storefront, order: string): Promise<Seen[] | null> {
  if (Date.now() < quietUntil) return null
  try { const { status, body } = await ask("look", { shop: shop.id, order }, LOOK); return status === 200 ? seenShape.parse(body).parts : null } catch (error) {
    // One that doesn't answer keeps one page waiting, and not every page.
    quietUntil = Date.now() + SILENCE
    console.error(JSON.stringify({ event: "order_parts_silent", storefront: shop.id, reason: (error as Error).name }))
    return null
  }
}
/** Asks a seller to take goods back. "refused": it can't be asked for any more. "failed": nobody knows whether it arrived, and the same form may be sent again. */
export async function askSeller(shop: Storefront, x: Omit<z.input<typeof ASKS.return>, "shop">): Promise<"sent" | "refused" | "failed"> {
  try { const { status } = await ask("return", { shop: shop.id, ...x }, SEND); return status === 200 ? "sent" : status === 409 ? "refused" : "failed" } catch (error) {
    console.error(JSON.stringify({ event: "return_not_asked", storefront: shop.id, reason: (error as Error).name }))
    return "failed"
  }
}

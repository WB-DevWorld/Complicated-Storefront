import { Database, newId, type PlaceId } from "../src/platform/index.js"
import { Registry } from "../src/registry/index.js"
import type { startBackend } from "./start.js"

type On = Awaited<ReturnType<typeof startBackend>>
export type Sold = { product?: string | null; variant?: string; pieces?: number; goods?: number; paid?: boolean; test?: boolean }
/** One line of a seller's in an order of its own, as the area `parts` keeps it: paid unless said otherwise, and placed so many days ago. */
export async function soldAt(on: On, id: PlaceId, order: string, ago: number, more: Sold = {}) {
  const place = (await on.app.get(Registry).place(id))!, at = `${new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)}T10:00:00Z`, part = newId("prt"), goods = more.goods ?? 1000, test = more.test ?? false, whose = [place.business, place.host, place.store, place.id], product = more.product === undefined ? "prod_a" : more.product
  await on.app.get(Database).as("parts", async (tx) => {
    await tx.query("insert into parts.orders (id, number, business, store, currency, total, test, placed_at) values ($1, 1, $2, $3, 'GHS', $4, $5, $6)", [order, place.host, place.store, goods, test, at])
    await tx.query("insert into parts.parts (id, business, host, store, place, order_id, currency, placed_at, paid_at, test, goods, goods_tax, delivery, delivery_tax, state, return_days) values ($1, $2, $3, $4, $5, $6, 'GHS', $7, $8, $9, $10, 0, 0, 0, 'ready', 14)", [part, ...whose, order, at, more.paid === false ? null : at, test, goods])
    await tx.query("insert into parts.lines (id, part, business, host, store, place, product, variant, title, pieces, total, tax) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0)", [`line-${order}`, part, ...whose, product, product && (more.variant ?? `${product}_one`), product ? `Goods ${product}` : "Paint, mixed by hand", more.pieces ?? 1, goods])
  })
}
/** Every order placed before then is read. */
export const ordersUntil = (on: On, at: Date) => on.app.get(Database).as("parts", (tx) => tx.query("insert into parts.reach (complete_at) values ($1) on conflict (the_one) do update set complete_at = excluded.complete_at", [at]))

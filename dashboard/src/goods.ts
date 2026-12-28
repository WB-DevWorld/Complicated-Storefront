import { APIError, type Payload } from "payload"
import { sees } from "./access"
import { Away, askBackend, backendOf, told } from "./backend"
import type { Now } from "./businesses"
import type { Shop } from "./orders"
import { ask } from "./profit"
import { NotReached } from "./part"
import { SEEING, wantsOf } from "./wants"

/**
 * What sells in a shop, what doesn't, and what is missing (docs/architecture/STORE-REVIEWS.md). The back end works it
 * out. This file asks who may, and brings what customers wait for. Off until BACKEND_PARTS names `goods`.
 */
export const goodsOn = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("goods") && backendOf() !== null

type Amount = { currency: string; amount: number }
type Named = { product: string | null; title: string | null; handle: string | null }
/** The same as in backend/src/insight/goods.ts. Amounts are whole minor units. Null: not known, or not for this person. */
export type GoodsReport = {
  source: "orders" | "counted"; ordersUntil: string | null; complete: boolean; stockReadAt: string | null; stockDays: number
  onSale: number | null; soldOut: number | null; pieces: number; earlier: number
  best: (Named & { pieces: number; earlier: number; amounts: Amount[] | null; stock: "all" | "some" | "none" | null })[]
  categories: { name: string; pieces: number; amounts: Amount[] | null }[]
  slow: (Named & { pieces: number; available: number | null; lasts: number | null })[]
  gone: (Named & { kinds: string[]; whole: boolean; pieces: number; earlier: number; people: number; days: number })[]
  doubts: (Named & { why: "none" | "place" | "never" | "mixed"; kinds: string[] })[]
  all: { best: number; categories: number; slow: number; gone: number; doubts: number }
}

const DAY = 86_400_000, day = (ago: number) => new Date(Date.now() - ago * DAY).toISOString().slice(0, 10), MOST_WISHES = 200
/** What customers ask for, and whether this person may see it at all. "away": it can't be told now. */
async function wishesOf(payload: Payload, user: unknown, shop: number) {
  if (!sees(user, shop, SEEING)) return "hidden" as const
  try { return (await wantsOf(payload, user, shop, { most: MOST_WISHES })).list } catch (error) { if (error instanceof NotReached) return "away" as const; throw error }
}
/** The last so many whole days. Today isn't over, so it isn't in them. The caller has checked that the person may see the shop's numbers. */
export async function goodsOf(payload: Payload, user: unknown, shop: Shop, days: number) {
  const from = day(days), before = day(0), wishes = await wishesOf(payload, user, shop.id), stock = sees(user, shop.id, "products.see")
  const asked = typeof wishes === "string" ? [] : wishes.flatMap((w) => (w.missing === "back" && w.product ? [{ product: w.product, variant: w.variant, people: w.people }] : []))
  const r = await ask<GoodsReport>("insight/goods", { channel: shop.channel, shop: shop.key, from, before, asked }), silent = <T extends { amounts: Amount[] | null }>(x: T): T => ({ ...x, amounts: null })
  // What an order brought is only for whoever may see amounts, and how many pieces are left for whoever may see the products. That something is sold out, any customer sees.
  const mine: GoodsReport = { ...r, ...(shop.money ? {} : { best: r.best.map(silent), categories: r.categories.map(silent) }), ...(stock ? {} : { slow: r.slow.map((s) => ({ ...s, available: null, lasts: null })) }) }
  return { ...mine, from, last: day(1), wishes, products: stock }
}

/** For the people of a store or of a seller's place, who are mostly no staff here. `notYet`: nothing can be said so far. The back end decides who may see it. */
export type GoodsHere = { name: string; /** Null: the whole store. */ seller: string | null } & ({ notYet: true } | (GoodsReport & { notYet?: undefined }))
export async function goodsHere({ who }: Now, at: object, days: number) {
  const from = day(days), before = day(0)
  try { return { ...await askBackend<GoodsHere>("insight/goods/here", { at, from, before }, undefined, who), from, last: day(1) } } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "profit_away", reason: told(error) }))
    throw new NotReached("The numbers can't be reached right now. Try again in a few minutes.")
  }
}

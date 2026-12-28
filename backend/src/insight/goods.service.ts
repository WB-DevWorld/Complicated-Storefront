import { Inject, Injectable } from "@nestjs/common"
import { Engine } from "../engine/index.js"
import { Totals } from "../measuring/index.js"
import { Parts } from "../parts/index.js"
import type { StoreId } from "../platform/index.js"
import { type Place, Registry, type Store, type Where } from "../registry/index.js"
import { Stock } from "../stock/index.js"
import { type Asked, type Goods, goodsReport, soldCounted, soldFrom } from "./goods.js"

export type GoodsAsked = { channel: string; shop: string; from: string; before: string; asked: Asked[] }
/** `source`: "orders" are paid order lines, less what came back. "counted" are pieces in orders the shop counted, paid or not, without money. */
export type GoodsAnswer = Goods & { source: "orders" | "counted"; /** Of order lines. Null: nobody can tell. */ ordersUntil: string | null; complete: boolean; stockReadAt: string | null; stockDays: number }

/** For the people of a store or of a seller's place. `notYet`: orders are not read, or Medusa doesn't know the store, so nothing can be said. */
export type GoodsHere = { name: string; seller: string | null } & ({ notYet: true } | (GoodsAnswer & { notYet?: never }))
type Period = Pick<GoodsAsked, "from" | "before">

/** What a shop's goods did in a period, worked out anew each time it is asked. */
@Injectable()
export class GoodsReports {
  constructor(@Inject(Registry) private readonly registry: Registry, @Inject(Totals) private readonly totals: Totals, @Inject(Stock) private readonly stock: Stock, @Inject(Parts) private readonly parts: Parts, @Inject(Engine) private readonly engine: Engine) {}

  /** For the dashboard's staff, who name a shop and its sales channel. */
  async of({ channel, shop, ...x }: GoodsAsked): Promise<GoodsAnswer> {
    await this.registry.sameBusiness(shop, channel)
    // While nobody has said which store this channel belongs to, its orders are not told apart. That is something else than no sales.
    const known = await this.registry.known({ system: "medusa", kind: "sales_channel", theirs: channel })
    return (await this.work(channel, shop, known && (await this.registry.storeByKey(shop)), null, x))!
  }

  /** For whoever works in a store or at a seller's place, which `Rights` has checked. `amounts`: this person may see what goods brought. */
  async here(where: Where & { store: StoreId }, amounts: boolean, period: Period): Promise<GoodsHere> {
    const store = (await this.registry.store(where.store))!, place = where.place ? await this.registry.place(where.place) : null, names = { name: store.name, seller: place && !place.own ? place.name : null }
    const channel = await this.registry.nameOf(store.id, "medusa", "sales_channel"), r = channel && (await this.work(channel, store.key, store, place, { ...period, asked: [] }))
    if (!r) return { ...names, notYet: true }
    const silent = <T extends { amounts: unknown }>(x: T) => ({ ...x, amounts: null })
    return { ...names, ...r, ...(amounts ? {} : { best: r.best.map(silent), categories: r.categories.map(silent) }) }
  }

  /** Null: only for one seller among several, while orders are not read. What the shop counted doesn't say who sold it. */
  private async work(channel: string, shop: string, store: Store | null, place: Place | null, { from, before, asked }: Omit<GoodsAsked, "channel" | "shop">): Promise<GoodsAnswer | null> {
    const day = (x: string) => new Date(`${x}T00:00:00Z`), start = day(from), end = day(before), days = (end.getTime() - start.getTime()) / 86_400_000, earlier = new Date(start.getTime() - days * 86_400_000)
    // In a store with one seller everything is that one's, also what was never linked to an offer.
    const only = place && store?.kind === "marketplace" ? place : null
    // Asked first: an order that comes in between is then in the report and not promised.
    const until = await this.parts.completeUntil(), lines = until && store && (await this.parts.sold({ store: store.id, ...(only ? { place: only.id } : {}), from: earlier, before: end }))
    if (only && !lines) return null
    const shelf = await this.stock.of(channel, from, before), theirs = only && (await this.engine.allOf("version", only.business))
    const counted = async (a: string, b: string) => soldCounted(await this.totals.soldIn({ shop, from: a, before: b }))
    const [now, was] = lines ? [soldFrom(lines.filter((l) => Date.parse(l.placedAt) >= start.getTime())), soldFrom(lines.filter((l) => Date.parse(l.placedAt) < start.getTime()))]
      : await Promise.all([counted(from, before), counted(earlier.toISOString().slice(0, 10), from)])
    return { source: lines ? "orders" : "counted", ordersUntil: lines && until!.toISOString(), complete: lines !== null && until! >= end, stockReadAt: shelf.readAt?.toISOString() ?? null, stockDays: shelf.daysRead,
      ...goodsReport({ days, from, now, earlier: was, kinds: shelf.readAt && (theirs ? shelf.kinds.filter((k) => theirs.has(k.variant)) : shelf.kinds), asked }) }
  }
}

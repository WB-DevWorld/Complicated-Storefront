import { Inject, Injectable, Optional } from "@nestjs/common"
import { Totals } from "../measuring/index.js"
import { Stock } from "../stock/index.js"
import { type Asked, type Goods, goodsReport, soldCounted, soldFrom, type SoldLine } from "./goods.js"

/** Where order lines come from. The area with the order parts will give them; nobody does yet. */
export interface SoldLines {
  /** Null: this store's lines are not kept, which is something else than none. With `place`, only that seller's. */
  sold(of: { channel: string; shop: string; place?: string; from: Date; before: Date }): Promise<SoldLine[] | null>
  /** Every line of an order placed before then is here. Null: nobody can tell. */
  completeUntil(): Promise<Date | null>
}
export const SOLD_LINES = Symbol("SoldLines")

export type GoodsAsked = { channel: string; shop: string; from: string; before: string; asked: Asked[] }
/** `source`: "orders" are paid order lines, less what came back. "counted" are pieces in orders the shop counted, paid or not, without money. */
export type GoodsAnswer = Goods & { source: "orders" | "counted"; /** Of order lines. Null: nobody can tell. */ ordersUntil: string | null; complete: boolean; stockReadAt: string | null; stockDays: number }

/** What a shop's goods did in a period, worked out anew each time it is asked. */
@Injectable()
export class GoodsReports {
  constructor(@Inject(Totals) private readonly totals: Totals, @Inject(Stock) private readonly stock: Stock, @Optional() @Inject(SOLD_LINES) private readonly lines?: SoldLines) {}

  async of({ channel, shop, from, before, asked }: GoodsAsked): Promise<GoodsAnswer> {
    const day = (x: string) => new Date(`${x}T00:00:00Z`), start = day(from), end = day(before), days = (end.getTime() - start.getTime()) / 86_400_000, earlier = new Date(start.getTime() - days * 86_400_000)
    // Asked first: an order that comes in between is then in the report and not promised.
    const until = (await this.lines?.completeUntil()) ?? null
    const lines = (await this.lines?.sold({ channel, shop, from: earlier, before: end })) ?? null, shelf = await this.stock.of(channel, from, before)
    const counted = async (a: string, b: string) => soldCounted(await this.totals.soldIn({ shop, from: a, before: b }))
    const [now, was] = lines ? [soldFrom(lines.filter((l) => Date.parse(l.placedAt) >= start.getTime())), soldFrom(lines.filter((l) => Date.parse(l.placedAt) < start.getTime()))]
      : await Promise.all([counted(from, before), counted(earlier.toISOString().slice(0, 10), from)])
    return { source: lines ? "orders" : "counted", ordersUntil: lines && until ? until.toISOString() : null, complete: lines !== null && until !== null && until >= end, stockReadAt: shelf.readAt?.toISOString() ?? null, stockDays: shelf.daysRead,
      ...goodsReport({ days, from, now, earlier: was, kinds: shelf.readAt && shelf.kinds, asked }) }
  }
}

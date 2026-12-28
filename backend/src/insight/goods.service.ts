import { Inject, Injectable } from "@nestjs/common"
import { Totals } from "../measuring/index.js"
import { Parts } from "../parts/index.js"
import { Registry } from "../registry/index.js"
import { Stock } from "../stock/index.js"
import { type Asked, type Goods, goodsReport, soldCounted, soldFrom } from "./goods.js"

export type GoodsAsked = { channel: string; shop: string; from: string; before: string; asked: Asked[] }
/** `source`: "orders" are paid order lines, less what came back. "counted" are pieces in orders the shop counted, paid or not, without money. */
export type GoodsAnswer = Goods & { source: "orders" | "counted"; /** Of order lines. Null: nobody can tell. */ ordersUntil: string | null; complete: boolean; stockReadAt: string | null; stockDays: number }

/** What a shop's goods did in a period, worked out anew each time it is asked. */
@Injectable()
export class GoodsReports {
  constructor(@Inject(Registry) private readonly registry: Registry, @Inject(Totals) private readonly totals: Totals, @Inject(Stock) private readonly stock: Stock, @Inject(Parts) private readonly parts: Parts) {}

  async of({ channel, shop, from, before, asked }: GoodsAsked): Promise<GoodsAnswer> {
    const day = (x: string) => new Date(`${x}T00:00:00Z`), start = day(from), end = day(before), days = (end.getTime() - start.getTime()) / 86_400_000, earlier = new Date(start.getTime() - days * 86_400_000)
    await this.registry.sameBusiness(shop, channel)
    // Asked first: an order that comes in between is then in the report and not promised.
    const until = await this.parts.completeUntil(), lines = until && (await this.linesOf(channel, shop, earlier, end)), shelf = await this.stock.of(channel, from, before)
    const counted = async (a: string, b: string) => soldCounted(await this.totals.soldIn({ shop, from: a, before: b }))
    const [now, was] = lines ? [soldFrom(lines.filter((l) => Date.parse(l.placedAt) >= start.getTime())), soldFrom(lines.filter((l) => Date.parse(l.placedAt) < start.getTime()))]
      : await Promise.all([counted(from, before), counted(earlier.toISOString().slice(0, 10), from)])
    return { source: lines ? "orders" : "counted", ordersUntil: lines && until!.toISOString(), complete: lines !== null && until! >= end, stockReadAt: shelf.readAt?.toISOString() ?? null, stockDays: shelf.daysRead,
      ...goodsReport({ days, from, now, earlier: was, kinds: shelf.readAt && shelf.kinds, asked }) }
  }

  /** Null: nobody has said which store this channel belongs to, so its orders are not told apart. That is something else than no sales. */
  private async linesOf(channel: string, shop: string, from: Date, before: Date) {
    const known = await this.registry.known({ system: "medusa", kind: "sales_channel", theirs: channel }), store = known && (await this.registry.storeByKey(shop))
    return store && this.parts.sold({ store: store.id, from, before })
  }
}

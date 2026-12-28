import { Inject, Injectable } from "@nestjs/common"
import { Spending } from "../marketing/index.js"
import { Registry } from "../registry/index.js"
import { Sales } from "../sales/index.js"
import { profitReport, type OrderCosts, type Report } from "./profit.js"

/** The reports of a period. `ordersUntil`: every order placed before then is surely here. Null when nobody can tell. */
export type Overview = { ordersUntil: string | null; complete: boolean; reports: Report[] }
/** With an order missing, whatever takes costs off would be wrong, so those figures stay empty. What is known still shows. */
const unsure = (r: Report): Report => ({ ...r, beforeMarketing: null, profit: null, lines: r.lines.map((l) => ({ ...l, beforeMarketing: null, profit: null, spentPerOrder: null })) })

/** Revenue generated, revenue attributed and profit, worked out anew from the facts each time it is asked. */
@Injectable()
export class Reports {
  constructor(@Inject(Registry) private readonly registry: Registry, @Inject(Sales) private readonly sales: Sales, @Inject(Spending) private readonly spending: Spending) {}

  /** Until when Medusa's orders were surely all read. While nobody can tell, the report claims no profit. */
  private ordersUntil(): Promise<Date | null> { return this.sales.completeUntil() }

  /** For staff: the same reports, and whether all orders are in them. */
  async overview(channel: string, shop: string, from: string, before: string): Promise<Overview> {
    await this.registry.sameBusiness(shop, channel)
    // Asked first: an order that comes in between is then in the report and not promised.
    const until = await this.ordersUntil(), complete = until !== null && until >= new Date(`${before}T00:00:00Z`), reports = await this.profit(channel, from, before, shop)
    return { ordersUntil: until?.toISOString() ?? null, complete, reports: complete ? reports : reports.map(unsure) }
  }

  /**
   * One report for each currency, of the orders **placed** in a sales channel from one day (UTC) until before another.
   * A refund counts with the day its order was placed, so an old period can still change.
   * With `shop`, an order in the channel that says it was made in another shop stays out.
   */
  async profit(channel: string, from: string, before: string, shop?: string): Promise<Report[]> {
    const day = (x: string) => new Date(`${x}T00:00:00Z`)
    const [all, spent] = await Promise.all([this.sales.ordersIn(channel, day(from), day(before)), this.spending.spentIn(channel, from, before)])
    const orders = all.filter((o) => !shop || !o.shop || o.shop === shop)
    // ERPNext keeps what an order cost and doesn't tell us yet (E9 in docs/plan/REQUESTS-TO-TEAMS.md), so every cost is
    // missing and no profit is claimed. Medusa doesn't say yet whether an order was paid with test money (M18).
    const costs: ReadonlyMap<string, OrderCosts> = new Map(), sold = orders.map((o) => ({ ...o, test: null }))
    return [...new Set([...orders, ...spent].map((x) => x.currency))].sort().map((currency) =>
      profitReport({ currency, orders: sold.filter((o) => o.currency === currency), costs, spent: spent.filter((s) => s.currency === currency) }))
  }
}

import { Inject, Injectable } from "@nestjs/common"
import { Spending } from "../marketing/index.js"
import { Sales } from "../sales/index.js"
import { profitReport, type OrderCosts, type Report } from "./profit.js"

/** Revenue generated, revenue attributed and profit, worked out anew from the facts each time it is asked. */
@Injectable()
export class Reports {
  constructor(@Inject(Sales) private readonly sales: Sales, @Inject(Spending) private readonly spending: Spending) {}

  /**
   * One report for each currency, of the orders **placed** in a sales channel from one day (UTC) until before another.
   * A refund counts with the day its order was placed, so an old period can still change.
   */
  async profit(channel: string, from: string, before: string): Promise<Report[]> {
    const day = (x: string) => new Date(`${x}T00:00:00Z`)
    const [orders, spent] = await Promise.all([this.sales.ordersIn(channel, day(from), day(before)), this.spending.spentIn(channel, from, before)])
    // ERPNext keeps what an order cost and doesn't tell us yet (E9 in docs/plan/REQUESTS-TO-TEAMS.md), so every cost is
    // missing and no profit is claimed. Medusa doesn't say yet whether an order was paid with test money (M18).
    const costs: ReadonlyMap<string, OrderCosts> = new Map(), sold = orders.map((o) => ({ ...o, test: null }))
    return [...new Set([...orders, ...spent].map((x) => x.currency))].sort().map((currency) =>
      profitReport({ currency, orders: sold.filter((o) => o.currency === currency), costs, spent: spent.filter((s) => s.currency === currency) }))
  }
}

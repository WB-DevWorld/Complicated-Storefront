import { Injectable } from "@nestjs/common"
import { type PlaceId, refuse, type StoreId } from "../platform/index.js"
import { slice } from "./split.js"

/** What the platform takes from a sale of the store, by its plan: hundredths of a percent, and whole minor units once for each payment. */
export type Fee = { percent: number; fixed: number; /** Of the fixed amount. */ currency: string }
/** Paystack's code of an account. Null: the platform's own, whose money isn't divided off. */
type Code = string | null
export type Going = { /** Undefined: the store can't take money yet, or has no plan. */ store: Code | undefined; fee: Fee | null; /** A place that can't take money yet is left out. */ places: Map<PlaceId, Code> }

/** Where a store's and its sellers' money goes: what `parts` needs from the area `receiving`, which isn't built yet. Until then `NoAccounts` stands here, and no payment is divided. */
@Injectable()
export abstract class Accounts { abstract of(store: StoreId, places: PlaceId[]): Promise<Going> }
@Injectable()
export class NoAccounts extends Accounts { of = async (): Promise<Going> => ({ store: undefined, fee: null, places: new Map() }) }

/** The store's fee for each of its parts, in their order. The fixed amount is taken once, so each part bears some of it by its size. */
export function feesOf(fee: Fee | null, totals: number[], currency: string): ({ percent: number; fixed: number } | null)[] {
  if (!fee) return totals.map(() => null)
  if (fee.fixed && fee.currency !== currency) refuse("This store can't take payments in this currency", 409)
  const all = totals.reduce((a, b) => a + b, 0); let before = 0
  return totals.map((t) => { const fixed = slice(fee.fixed, all, before, t); before += t; return { percent: fee.percent, fixed } })
}

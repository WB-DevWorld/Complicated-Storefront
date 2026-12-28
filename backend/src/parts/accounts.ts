import { Injectable } from "@nestjs/common"
import type { PlaceId, StoreId } from "../platform/index.js"

/** What the platform takes: hundredths of a percent, and whole minor units. */
export type Fee = { percent: number; fixed: number }
/** Paystack's code of an account. Null: the platform's own, whose money isn't divided off. */
type Code = string | null
export type Going = { /** Undefined: the store can't take money yet. */ store: Code | undefined; /** A place that can't take money yet is left out. */ places: Map<PlaceId, { account: Code; fee: Fee | null }> }

/** Where a store's and its sellers' money goes: what `parts` needs from the area `receiving`, which isn't built yet. Until then `NoAccounts` stands here, and no payment is divided. */
@Injectable()
export abstract class Accounts { abstract of(store: StoreId, places: PlaceId[]): Promise<Going> }
@Injectable()
export class NoAccounts extends Accounts { of = async (): Promise<Going> => ({ store: undefined, places: new Map() }) }

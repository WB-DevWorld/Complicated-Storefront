import { Injectable } from "@nestjs/common"

/** A seller place, as the registry knows it. `host`: the business that owns the store. `shop`: the store's short name in the dashboard. */
export type Place = { id: string; business: string; store: string; host: string; shop: string; /** Business, store and place are all open. */ selling: boolean }
export type Store = { id: string; host: string; shop: string }

/**
 * What this area asks the registry. Until `registry` is merged there are no places, so nobody can make an offer here
 * and nothing is shown. The tests put made-up places in. A number in a question is never a proof: the owner comes from here.
 */
@Injectable()
export class Places {
  async place(_id: string): Promise<Place | null> { return null }
  async store(_id: string): Promise<Store | null> { return null }
}

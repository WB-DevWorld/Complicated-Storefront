import { Inject, Injectable } from "@nestjs/common"
import { Registry } from "../registry/index.js"
import type { AskedSeller } from "./shapes.js"

/** Who sells in a store with several sellers, for the shop's pages. All of it comes from the registry, and only what every visitor may read leaves. */
@Injectable()
export class Sellers {
  constructor(@Inject(Registry) private readonly registry: Registry) {}

  async markets(stores: string[]) {
    const asked = new Set(stores)
    return { markets: (await this.registry.marketplaces()).filter((s) => s.status === "open" && asked.has(s.key)).map((s) => s.key) }
  }

  /** Nobody, when the store has one seller, or when this one may not sell now. */
  async seller({ store: key, by, is }: AskedSeller) {
    const store = await this.registry.storeByKey(key)
    if (store?.kind !== "marketplace") return { seller: null }
    const business = by === "company" ? (await this.registry.known({ system: "erpnext", kind: "company", theirs: is }))?.business : undefined
    const p = (await this.registry.placesIn(store.id)).find((x) => by === "own" ? x.own : by === "handle" ? x.handle === is : by === "place" ? x.id === is : x.business === business)
    if (!p?.sells) return { seller: null }
    const company = await this.registry.nameOf(p.business, "erpnext", "company")
    return { seller: { place: p.id, name: p.name, handle: p.handle, since: p.joinedAt.toISOString(), own: p.own, companies: company ? [company] : [] } }
  }
}

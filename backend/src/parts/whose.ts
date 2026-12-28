import { Inject, Injectable } from "@nestjs/common"
import { Engine } from "../engine/index.js"
import type { BusinessId, PlaceId, StoreId, Tx } from "../platform/index.js"
import { type Place, Registry, type Store, type Terms } from "../registry/index.js"
import type { Leaf, Share } from "./split.js"

/** Something about an order that only a person can put right. It is written on the order, and whatever can go on goes on. */
export class NeedsPerson extends Error {}

export type Goods = { id: string; variant: string | null; title: string; total: number; tax: number }
export type Carrying = { id: string; name: string; profile: string | null; total: number; tax: number }

/** Says whose goods, deliveries and orders are. Never from what a browser sent: from the registry and from our links to Medusa. */
@Injectable()
export class Whose {
  constructor(@Inject(Registry) private readonly registry: Registry, @Inject(Engine) private readonly engine: Engine) {}

  /** Null when this sales channel is no store of the platform. */
  async store(channel: string, shop: string | null, tx?: Tx): Promise<Store | null> {
    const known = await this.registry.known({ system: "medusa", kind: "sales_channel", theirs: channel }, tx), id = known?.store ?? ((await this.engine.ours("channel", channel))?.id as StoreId | undefined)
    if (!id) return null
    const store = await this.registry.store(id, tx)
    if (!shop || !store || shop === store.key) return store
    // Two shops of one business may share a channel. The name on the order is only believed within that business.
    const named = await this.registry.storeByKey(shop, tx)
    return named?.business === store.business ? named : store
  }

  keyOf(store: StoreId, tx?: Tx) { return this.registry.store(store, tx).then((s) => s!.key) }

  /** The place of each line and delivery. In a store with one seller everything is that one's. */
  async leaves(store: Store, lines: Goods[], deliveries: Carrying[], tx?: Tx): Promise<Leaf[]> {
    if (store.kind === "single") return [...lines.map((l) => leaf(l, "goods", store.own)), ...deliveries.map((d) => leaf(d, "delivery", store.own))]
    const places = await this.registry.placesIn(store.id, tx), leaves: Leaf[] = []
    for (const l of lines) {
      const link = l.variant ? await this.engine.ours("version", l.variant) : null, place = link && places.find((p) => p.business === link.business)
      if (!place) throw new NeedsPerson(`Nobody knows who sells this: ${l.title}`)
      leaves.push(leaf(l, "goods", place.id))
    }
    for (const d of deliveries) {
      const link = d.profile ? await this.engine.ours("shipping-profile", d.profile) : null, place = link && places.find((p) => p.id === link.id)
      if (!place || !leaves.some((l) => l.kind === "goods" && l.place === place.id)) throw new NeedsPerson(`The delivery "${d.name}" belongs to no seller of this order`)
      leaves.push(leaf(d, "delivery", place.id))
    }
    return leaves
  }

  /** These places with the terms of this day. */
  async facts(places: PlaceId[], day: string, tx?: Tx): Promise<Map<PlaceId, Place & { terms: Terms }>> {
    const found = new Map<PlaceId, Place & { terms: Terms }>()
    for (const id of places) {
      const place = await this.registry.place(id, tx), terms = await this.registry.termsOf(id, day, tx)
      if (!place || !terms) throw new NeedsPerson(`Nothing was agreed with the seller ${place?.name ?? id} about commission`)
      found.set(id, { ...place, terms })
    }
    return found
  }
}
const leaf = ({ id, total, tax }: { id: string; total: number; tax: number }, kind: Leaf["kind"], place: PlaceId): Leaf => ({ id, kind, place, total, tax })
export function byPlace(all: Share[]) {
  const found = new Map<PlaceId, Share[]>()
  for (const s of all) found.set(s.place, [...(found.get(s.place) ?? []), s])
  return new Map([...found].sort(([a], [b]) => (a < b ? -1 : 1)))
}
export type Of = { business: BusinessId; host: BusinessId; store: StoreId; place: PlaceId }

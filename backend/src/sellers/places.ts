import { randomUUID } from "node:crypto"
import { Injectable } from "@nestjs/common"
import type { Tx } from "../platform/index.js"

export type PlaceStatus = "active" | "paused" | "suspended" | "closed"
export type NewPlace = { store: string; name: string; company: string | null; country: string; /** Hundredths of a percent. */ commission: number; payoutDays: number; /** Who applied: they become the owner of the place. */ owner: string }

/**
 * All that this area wants from the registry, which owns businesses, places, their status and terms, and people's rights
 * in them (docs/architecture/STORES-AND-SELLERS.md). Until the registry is there, this only makes the numbers up, so
 * that joining can be tried. No store can be opened to sellers while that is so (`ready`).
 */
@Injectable()
export class Places {
  readonly ready: boolean = false
  /** In the transaction of the approval: neither exists without the other. */
  async make(_: Tx, _place: NewPlace): Promise<{ business: string; place: string }> { return { business: `biz_${randomUUID()}`, place: `plc_${randomUUID()}` } }
  async set(_: Tx, _place: string, _status: PlaceStatus): Promise<void> {}
  async join(_: Tx, _place: string, _person: string): Promise<void> {}
  async leave(_: Tx, _place: string, _person: string): Promise<void> {}
}

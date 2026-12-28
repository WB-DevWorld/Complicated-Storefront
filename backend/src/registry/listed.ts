import { Body, Controller, HttpCode, Inject, Injectable, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { Database, FromDashboard, refuse, Refused, Shape, type Tx } from "../platform/index.js"
import { Registry, type Known, type StoreStatus } from "./registry.service.js"

const name = z.string().trim().min(1).transform((x) => x.slice(0, 120).trim()), id = z.int().min(1)
const brand = z.strictObject({ id, name, legalName: z.string().max(200).nullable(), country: z.string().regex(/^[A-Z]{2}$/).nullable(), status: z.enum(["active", "suspended", "closed"]) })
const shop = z.strictObject({ id, key: z.string().regex(/^[a-z0-9-]{1,60}$/), name, brand: id.nullable(), status: z.enum(["preparing", "open", "paused"]), found: z.boolean(), channel: z.string().min(1).max(200).nullable() })
export const listShape = z.strictObject({ brands: z.array(brand).max(10_000), shops: z.array(shop).max(10_000) })
export type List = z.output<typeof listShape>
/** What was not taken over, and why. A person has to look at it. */
export type Left = { brand: number; why: string } | { shop: string; why: string }

const BY = "dashboard", called = (kind: "brand" | "shop", theirs: number): Known => ({ system: "dashboard", kind, theirs: String(theirs) })

/**
 * The brands and shops as the dashboard has them now, all at once. The registry follows, one by one, so that a shop
 * that can't be taken over never holds the others up. Sent again as it was, nothing changes.
 */
@Injectable()
export class Listed {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry) {}

  async take({ brands, shops }: List): Promise<{ left: Left[] }> {
    const left: Left[] = []
    const each = async (which: { brand: number } | { shop: string }, work: (tx: Tx) => Promise<unknown>) => {
      try { await this.db.as("registry", work) } catch (error) {
        if (!(error instanceof Refused)) throw error
        left.push({ ...which, why: error.words })
      }
    }
    for (const b of brands) await each({ brand: b.id }, (tx) => this.registry.makeBusiness({ name: b.name, legalName: b.legalName, country: b.country ?? "ZZ", known: called("brand", b.id), by: BY }, tx))
    // Two shops of one brand in one channel: it goes by the first, and the name on an order tells them apart. Of two brands: nobody could say whose an order is.
    const inChannel = Map.groupBy(shops.filter((s) => s.channel).toSorted((a, b) => a.id - b.id), (s) => s.channel!)
    for (const s of shops) await each({ shop: s.key }, (tx) => this.shop(tx, s))
    for (const s of shops) await each({ shop: s.key }, async (tx) => {
      const same = inChannel.get(s.channel ?? "") ?? [], store = await this.registry.known(called("shop", s.id), tx)
      if (same.some((x) => x.brand !== s.brand)) refuse("Shops of different brands share its sales channel in Medusa")
      if (same[0] === s && store?.store) await this.registry.name(store.store, { system: "medusa", kind: "sales_channel", theirs: s.channel! }, BY, tx)
    })
    // Last, because a business that isn't active gets no new shop.
    for (const b of brands) await each({ brand: b.id }, async (tx) => {
      const { business } = (await this.registry.known(called("brand", b.id), tx))!, was = (await this.registry.business(business, tx))!
      await this.registry.changeBusiness(business, { name: b.name, legalName: b.legalName, status: b.status, ...(was.country === "ZZ" && b.country ? { country: b.country } : {}), by: BY }, tx)
    })
    return { left }
  }

  private async shop(tx: Tx, s: List["shops"][number]) {
    const business = s.brand === null ? null : (await this.registry.known(called("brand", s.brand), tx))?.business ?? refuse("Its brand isn't in the list")
    const known = await this.registry.known(called("shop", s.id), tx)
    let store = known?.store ? await this.registry.store(known.store, tx) : await this.registry.storeByKey(s.key, tx)
    if (!store) store = business ? await this.registry.makeStore({ business, key: s.key, name: s.name, by: BY }, tx) : await this.registry.houseStore(s.key, tx)
    if (store.key !== s.key) store = await this.registry.changeKey(store.id, s.key, BY, tx)
    if (business) await this.registry.giveStore(store.id, business, BY, tx)
    await this.registry.name(store.id, called("shop", s.id), BY, tx)
    // Suspended and closed for good are the platform's words. The dashboard doesn't know them, so it never lifts them.
    const own: StoreStatus[] = ["preparing", "open", "paused"]
    await this.registry.changeStore(store.id, { name: s.name, found: s.found, ...(own.includes(store.status) ? { status: s.status } : {}), by: BY }, tx)
  }
}

/** Only for the dashboard's server, which knows the shops. */
@Controller("registry")
@UseGuards(FromDashboard)
export class RegistryController {
  constructor(@Inject(Listed) private readonly listed: Listed) {}
  @Post("listed") @HttpCode(200)
  take(@Body(new Shape(listShape)) list: List) { return this.listed.take(list) }
}

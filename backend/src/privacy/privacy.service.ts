import { Inject, Injectable } from "@nestjs/common"
import { JoiningPrivacy } from "../joining/index.js"
import { MessagesPrivacy } from "../messages/index.js"
import { OpeningPrivacy } from "../opening/index.js"
import { PartnersPrivacy } from "../partners/index.js"
import { PartsPrivacy } from "../parts/index.js"
import { digitsOf, type Held, type Keeper, type Person, printOf, refuse, Refused, type Somebody } from "../platform/index.js"
import { Registry, RegistryPrivacy, Rights } from "../registry/index.js"
import { Sales } from "../sales/index.js"
import { SellersPrivacy } from "../sellers/index.js"
import { ServicePrivacy } from "../service/index.js"

/** In this order. `sellers` before `parts`: a dispute that is over lets go of nothing that the other still needs. */
export const KEEPERS = ["service", "messages", "partners", "sellers", "parts", "registry", "opening", "joining"] as const
type Name = (typeof KEEPERS)[number]
export type Asked = { shop: string | null; emails: string[]; phones: string[]; person: string | null }
/** `failed`: why nothing of this area went. Everything else went or stayed as it says. */
export type Erased = Record<Name, { gone: number; stays: Held[] } | { failed: string }>

/**
 * A number as people in Ghana type it: with the country's 233 or with a 0. Any other number is compared as it is. Never
 * by its last digits: another person's could end the same.
 */
export function waysOf(phone: string) {
  const digits = digitsOf(phone).replace(/^00/, ""), home = /^(?:233|0)(\d{9})$/.exec(digits)?.[1]
  return home ? [`233${home}`, `0${home}`, `00233${home}`, `2330${home}`] : [digits, `00${digits}`]
}

@Injectable()
export class Privacy {
  private readonly keepers: Record<Name, Keeper>
  constructor(@Inject(ServicePrivacy) service: ServicePrivacy, @Inject(MessagesPrivacy) messages: MessagesPrivacy, @Inject(PartnersPrivacy) partners: PartnersPrivacy, @Inject(SellersPrivacy) sellers: SellersPrivacy, @Inject(PartsPrivacy) parts: PartsPrivacy,
    @Inject(RegistryPrivacy) people: RegistryPrivacy, @Inject(OpeningPrivacy) opening: OpeningPrivacy, @Inject(JoiningPrivacy) joining: JoiningPrivacy, @Inject(Rights) private readonly rights: Rights, @Inject(Registry) private readonly registry: Registry, @Inject(Sales) private readonly sales: Sales) {
    this.keepers = { service, messages, partners, sellers, parts, registry: people, opening, joining }
  }

  async find(who: string, asked: Asked) {
    const { of, orders } = await this.whom(who, asked), areas = {} as Record<Name, { print: string; held: Held[] }>
    for (const k of KEEPERS) { const held = await this.keepers[k].find(of); areas[k] = { print: printOf(held), held } }
    // Medusa has these with name, phone and address. This service never takes them away there.
    return { areas, orders }
  }

  /** Each area is whole or untouched. Pressed again after a fault, it goes on where it stopped. */
  async erase(who: string, asked: Asked, prints: Record<Name, string>, by: Person): Promise<Erased> {
    const { of } = await this.whom(who, asked), done = {} as Erased
    for (const k of KEEPERS) {
      try { done[k] = await this.keepers[k].erase(of, prints[k], by) } catch (error) {
        // Without the message: a database's own can quote a row.
        if (!(error instanceof Refused)) console.error(JSON.stringify({ event: "erasing_failed", area: k, reason: (error as Error).name }))
        done[k] = { failed: error instanceof Refused ? error.words : "It didn't work, and nothing of this went. Look again, and then try once more." }
      }
    }
    return done
  }

  private async whom(who: string, { shop, emails, phones, person }: Asked): Promise<{ of: Somebody; orders: { number: number | null; shop: string | null; placedAt: string }[] }> {
    if (!this.rights.isOwner(who)) refuse("There is no such page, or it isn't yours", 404)
    const store = shop === null ? null : { key: shop, store: (await this.registry.storeByKey(shop))?.id ?? "" as const }, small = [...new Set(emails.map((e) => e.trim().toLowerCase()))]
    // Half an answer would look like a whole one.
    const orders = await this.sales.ordersWith(small).catch((error: unknown) => { console.error(JSON.stringify({ event: "persons_orders_unknown", reason: (error as Error).name })); return refuse("Medusa can't say right now which orders are theirs, so the answer would not be whole. Try again in a few minutes.", 503) })
    return { of: { shop: store, emails: small, phones: [...new Set(phones.flatMap(waysOf))], person, orders: orders.map((o) => o.id) },
      orders: orders.filter((o) => !shop || !o.shop || o.shop === shop).map(({ number, shop, placedAt }) => ({ number, shop, placedAt })) }
  }
}

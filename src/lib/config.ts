import { readFileSync } from "node:fs"
import { z } from "zod"
import { abroadSettings } from "@/settings/abroad"
import { accessSettings } from "@/settings/access"
import { authSettings } from "@/settings/auth"
import { brandSettings } from "@/settings/brand"
import { contentSettings } from "@/settings/content"
import { jobSettings } from "@/settings/jobs"
import { mediaSettings } from "@/settings/media"
import { newsletterSettings } from "@/settings/newsletter"
import { orderEmailSettings } from "@/settings/order-email"
import { campaignSettings } from "@/settings/campaigns"
import { referralSettings } from "@/settings/referrals"
import { searchSettings } from "@/settings/search"
import { seoSettings } from "@/settings/seo"
import { days, signalSettings } from "@/settings/signals"
import { supportSettings } from "@/settings/support"
import { visitorSettings } from "@/settings/visitors"
import { open } from "./vault"

/**
 * Every shop is a record here, never code. The records are read from the file named by
 * STOREFRONTS_FILE. Records published from the operator dashboard take their place (published.ts).
 * Keys are never readable in the record: it names the environment variable, or carries the key locked (vault.ts).
 */
const path = z.string().regex(/^(\/[a-z0-9-]+)*$/, "a path such as /shop, or empty")
const country = z.string().regex(/^[a-z]{2}$/)
const currency = z.string().regex(/^[a-z]{3}$/)
const language = z.enum(["en", "fr"])

export const storefrontSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  /** The address customers see. Links, redirects and search tags use it, never the Host header. */
  publicOrigin: z.url().refine((u) => new URL(u).origin === u, "an origin without a path"),
  publicPath: path,
  /** Host names that may carry this shop to the app. */
  hosts: z.array(z.string().min(1)).min(1),
  /** Domains the shop had before. They send visitors to the same page at publicOrigin. */
  formerHosts: z.array(z.string().min(1)).default([]),
  /** Closed for now by the brand or the platform owner: every page says so, and nothing can be ordered. */
  closed: z.boolean().default(false),
  /** Keys that came from the dashboard, encrypted for this shop alone, by the name the record uses for them (src/lib/vault.ts). */
  keys: z.record(z.string().regex(/^[A-Z][A-Z0-9_]*$/), z.string()).default({}),
  /** Names the variable with the secret the website in front adds as x-edge-key. */
  edgeKeyEnv: z.string().optional(),
  medusa: z.object({
    urlEnv: z.string(), publishableKeyEnv: z.string(),
    /** This shop's channel, to know which company sells here. */
    salesChannelId: z.string().optional(),
    /** The country the goods leave from. Anywhere else, only what the PIM allows abroad can be bought. */
    shipsFrom: country.optional(),
    /** Names the variable with the key that proves a signed-in customer to Medusa. */
    customerKeyEnv: z.string().optional(),
  }),
  /** Old paths inside the shop and where they went, such as "/gh/en/old": "/gh/en/new". */
  redirects: z.record(z.string().startsWith("/"), z.string().startsWith("/")).default({}),
  defaultLanguage: language,
  languages: z.array(language).min(1),
  excludedCountries: z.array(country).default([]),
  /** Countries with no Medusa region of their own show this country's prices and can't pay. */
  priceCountry: country.optional(),
  /** Countries where customers may pay. Everything else can browse. */
  checkoutCountries: z.array(country).default([]),
  countryLanguages: z.record(country, z.array(language).min(1)).default({}),
  /** Medusa payment providers this shop may use, with the names customers see. */
  payments: z.array(z.object({ provider: z.string(), label: z.partialRecord(language, z.string()), hosts: z.array(z.string()).default([]),
    /** The only currencies of a basket that may be paid this way, such as "usd". Left out, any at home and none abroad. Only the server's file sets it. */
    currencies: z.array(currency).min(1).optional(),
    /** What the payment company really charges, when it can't take the basket's currency: the customer then sees Medusa's exact amount before paying. Only the server's file sets it. */
    chargedIn: currency.optional(),
  })).default([]),
  /** What was decided for each country that goods are sent to from another. */
  abroad: abroadSettings,
  /** For a test shop with no way to pay: the basket and the checkout open all the same, and the last step says that nobody can pay. Only the server's file sets it. */
  tryCheckout: z.boolean().default(false),
  /** Several businesses sell here. A basket then has one delivery for each of them, and says whose the goods are. A business says so when it opens the shop, and for other shops the platform owner does. */
  marketplace: z.boolean().default(false),
  /** How customers may pay for delivery. Medusa sets the prices and where each choice is offered; this can only leave choices out. */
  delivery: z.object({
    /** The agreed fee with the order, the rider directly, or both: then the customer chooses. Picking up is always offered. */
    ways: z.array(z.enum(["order", "rider"])).min(1, "at least one way must stay on").default(["order", "rider"]),
    /** Only in these regions may the rider be paid. Left out, wherever Medusa offers it. */
    riderRegions: z.array(z.string().min(1)).min(1).optional(),
    /** Who brings goods of several sellers together: the short word its choices start with in Medusa. Only the server's file sets it. */
    mixedBy: z.string().regex(/^[a-z0-9]+$/).optional(),
    /** The days on which orders are delivered near the shop, said beside the choices. Left out, nothing is said. Only the server's file sets it. */
    days: days.optional(),
    /** Dates without delivery, such as "2027-01-01", beside those Medusa sends. Customers read them from a week before. Only the server's file sets it. */
    closed: z.array(z.iso.date()).optional(),
    /** Whether Medusa's own short names, French conditions, extra days with delivery and promise count too (src/lib/delivery-facts.ts). Only the server's file sets it. */
    fromMedusa: z.boolean().optional(),
  }).prefault({}),
  /** Address of a list of exchange rates, for local estimates only. */
  ratesUrl: z.url().optional(),
  brand: brandSettings,
  /** What staff changed in each theme, by the theme's name. Each theme keeps its own, so going back to one loses nothing. The theme checks them (src/themes/settings.ts). */
  themeSettings: z.record(z.string(), z.record(z.string(), z.union([z.string().max(500), z.number(), z.boolean()]))).default({}),
  seo: seoSettings,
  /** Words that mean the same in the shop's own search. */
  search: searchSettings,
  media: mediaSettings,
  signIn: authSettings,
  /** Being found from other shops, and what customers who signed in elsewhere may do here. */
  access: accessSettings,
  newsletter: newsletterSettings,
  /** A shop customers used before this one. Its accounts and orders stay there, so the account pages link to it. */
  earlierShop: z.object({
    /** Its account page, where the old password still works. */
    account: z.url({ protocol: /^https$/ }),
    /** Where somebody who ordered there without an account finds an order. */
    track: z.url({ protocol: /^https$/ }).optional(),
  }).optional(),
  /** Where a business's request for trade prices goes. Left out, the shop has no form for it. Only the server's file sets it. */
  tradeRequests: z.object({
    /** Names the variable with the address of the server that takes the request. */
    urlEnv: z.string(),
    /** Names the variable with that server's key and secret, as "key:secret". */
    keyEnv: z.string(),
    /** Our back end keeps each request first and passes it on by itself, through the dashboard. Not before docs/architecture/SIGN-IN.md says so. */
    keep: z.boolean().optional(),
  }).optional(),
  visitors: visitorSettings,
  orderEmails: orderEmailSettings,
  content: contentSettings,
  /** Sold, viewing now, customers, delivery the same day, opening times. All off until staff fill them in. */
  signals: signalSettings,
  /** "Paint a room" and everything it takes. No such page while it is empty. Only the server's file sets it, until the dashboard has a form for it. */
  jobs: jobSettings,
  /** Customers may review what they bought here, and approved reviews show. They need the operator dashboard. */
  reviews: z.boolean().default(false),
  /** Counts the way from a visit to an order, as totals of a day without anybody's data. The dashboard keeps them. */
  measure: z.boolean().default(false),
  /** Customers may type a discount code. Staff make the codes in Medusa. Before it is switched on, read docs/architecture/DISCOUNTS.md. */
  discountCodes: z.boolean().default(false),
  /** The basket has a link that puts the same goods in somebody else's own basket. */
  shareBasket: z.boolean().default(false),
  /** An order's page has a button that puts the same goods in the basket. */
  buyAgain: z.boolean().default(false),
  /** An order's page has a form that asks staff, by email, to take goods back. It needs `orderEmails` and the shop's own email address (src/lib/returns.ts). */
  returnRequests: z.boolean().default(false),
  /** The shop has a help page with a form that staff receive. */
  support: supportSettings,
  /** An order says which referral link brought the customer. Before it is switched on, read docs/architecture/REFERRALS.md. */
  referrals: referralSettings,
  /** An order says which campaign link brought the customer. Before it is switched on, read docs/architecture/CAMPAIGNS.md. */
  campaigns: campaignSettings,
  /** The basket, the quick order and product pages lead to a form that asks staff, by email, for a price. It needs `orderEmails` and the shop's own email address (src/lib/quotes.ts). */
  quoteRequests: z.boolean().default(false),
  /** The checkout takes the name and tax number of the business an order is for (src/lib/buyer.ts). Of use once the Commerce Bridge puts them on the invoice. */
  buyerDetails: z.boolean().default(false),
  /** A guest's order page offers an account, with the order in it. It needs sign-in, `medusa.customerKeyEnv`, and Medusa's call for it (src/auth/keep-order.tsx). */
  keepOrders: z.boolean().default(false),
  /** A guest finds an order again by its number and phone. It needs `medusa.customerKeyEnv` and Medusa's call for it (src/auth/find-order.ts). */
  findOrders: z.boolean().default(false),
  /** Set by the app on a draft that is shown on the preview address. */
  preview: z.boolean().default(false),
}).superRefine((s, ctx) => {
  if (!s.languages.includes(s.defaultLanguage)) ctx.addIssue({ code: "custom", message: "defaultLanguage must be in languages" })
  // Only the languages this shop is read in: a shop in one language has no words for another.
  const spoken = new Set([...s.languages, ...Object.values(s.countryLanguages).flat()])
  s.payments.forEach((p, i) => { for (const l of spoken) if (p.label[l] === undefined) ctx.addIssue({ code: "custom", path: ["payments", i, "label", l], message: "Invalid input: expected string, received undefined" }) })
  for (const c of [...s.checkoutCountries, ...s.seo.indexedCountries]) if (s.excludedCountries.includes(c)) ctx.addIssue({ code: "custom", message: `${c} is excluded` })
})
export type Storefront = z.infer<typeof storefrontSchema>
/** Medusa's name for Mobile Money that the customer sends by hand and staff confirm (src/lib/momo.ts). */
export const MOMO = "pp_momo_momo"
export type Language = z.infer<typeof language>

/** What nobody else may have: two shops may share a host name, never a host name and path. */
export const addressesOf = (s: Pick<Storefront, "hosts" | "publicPath">) => s.hosts.map((h) => `address ${h}${s.publicPath}`)
/** The host names a shop uses now. The public one counts too when a website in front of the app holds it. */
export const hostsNow = (s: Pick<Storefront, "hosts" | "publicOrigin">) => [...s.hosts, new URL(s.publicOrigin).host]
/** All that a clash of addresses can be about. */
export type Address = Pick<Storefront, "id" | "publicOrigin" | "publicPath" | "hosts" | "formerHosts">
/** Earlier domains that can't send visitors on to their shop, by shop: another shop uses the domain now, or named it first. */
export function lostHosts(list: Address[]) {
  const now = new Map<string, Set<string>>(), first = new Map<string, string>(), lost = new Map<string, string[]>()
  const older = list.filter((s) => s.formerHosts.length)
  if (older.length) for (const s of list) for (const h of hostsNow(s)) now.set(h, (now.get(h) ?? new Set()).add(s.id))
  for (const s of older) for (const h of new Set(s.formerHosts)) {
    const key = h + s.publicPath
    if (!first.has(key)) first.set(key, s.id)
    if ([...(now.get(h) ?? [])].some((id) => id !== s.id) || first.get(key) !== s.id) lost.set(s.id, [...(lost.get(s.id) ?? []), h])
  }
  return lost
}

export function parseStorefronts(json: unknown): Storefront[] {
  const list = z.array(storefrontSchema).min(1).parse(json)
  const seen = new Set<string>()
  for (const s of list) {
    for (const key of [`id ${s.id}`, ...addressesOf(s)]) {
      if (seen.has(key)) throw new Error(`Two storefronts share the same ${key}`)
      seen.add(key)
    }
  }
  for (const [id, hosts] of lostHosts(list)) throw new Error(`The earlier address ${hosts[0]} of ${id} belongs to another storefront`)
  return list
}

type Live = {
  list?: Storefront[]; from: "file" | "dashboard" | "copy"
  /** The dashboard's own address, as it says itself. Only that one may show a draft in a frame. */
  dashboard?: string
  /** Asks the dashboard now, for somebody who looks at a draft of this shop. */
  refresh?: (id: string) => Promise<unknown>
  /** The shops of this server's own file, by id. */
  own?: Set<string>
  /** The shops whose record came from the dashboard, and why a record was not used, or not whole. */
  published?: Set<string>; refused?: Record<string, string>
  /** When Medusa last gave each shop what it asked for. */
  medusaOk?: Map<string, number>
  /** Only while shops are loaded one at a time (on-demand.ts). Then `list` stays empty. */
  each?: Each
}
/** The shops of a server that loads each one when somebody needs it. */
export type Each = {
  /** The shops that this address may belong to, loaded. An error when nobody can say. */
  at: (host: string, pathname: string) => Promise<Storefront[]>
  load: (id: string) => Promise<Storefront | undefined>
  /** Whatever is in memory now. */
  held: () => Storefront[]; find: (id: string) => Storefront | undefined
  /** Every public shop, also those not loaded, with what the dashboard says of its address. */
  known: () => (Address & { closed?: boolean; found?: boolean; excluded?: string[] })[]
}
/** On globalThis, because Next.js bundles the proxy and the pages apart and each would keep its own. */
export const live = ((globalThis as { __storefronts?: Live }).__storefronts ??= { from: "file" })

export function fromFile(): Storefront[] {
  const file = process.env.STOREFRONTS_FILE
  if (!file) throw new Error("STOREFRONTS_FILE is not set")
  return parseStorefronts(JSON.parse(readFileSync(file, "utf8")))
}
/** All shops, or while they are loaded one at a time, only those in memory: then ask `live.each` for one that has to be there. */
export const storefronts = (): Storefront[] => live.each?.held() ?? (live.list ??= fromFile())

/** Whether the server's own file has this shop. One that only the dashboard has came later, and is another brand's until shown otherwise. */
export const inFile = (id: string) => (live.own ??= new Set(fromFile().map((s) => s.id))).has(id)

export function storefront(id: string): Storefront | undefined {
  return live.each ? live.each.find(id) : storefronts().find((s) => s.id === id)
}
/** The same for work that no visitor asked for, so nobody has loaded the shop yet. */
export const anyStorefront = async (id: string) => (live.each ? live.each.load(id) : storefront(id))

/** The quick stop, typed on the server: with any value here, no shop starts a payment. It can only close. Whoever paid already still gets their order. */
export const paymentsClosed = () => Boolean(process.env.PAYMENTS_CLOSED?.trim())

export const publicBase = (s: Storefront) => s.publicOrigin + s.publicPath

/**
 * A key by the name the record uses. What was typed on the server wins; then the shop's own locked
 * keys. Give the shop wherever its record names the key: without it, only the server's are found.
 */
export function secret(name: string, shop?: Pick<Storefront, "id" | "keys" | "preview">): string {
  const value = process.env[name]
  if (value) return value
  const sealed = shop?.keys?.[name]
  // A draft has the id of its shop with an ending, and the keys were locked for the shop.
  if (sealed) return open(shop.preview ? shop.id.replace(/--draft$/, "") : shop.id, name, sealed)
  throw new Error(`${name} is not set`)
}

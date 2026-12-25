import { readFileSync } from "node:fs"
import { z } from "zod"
import { authSettings } from "@/settings/auth"
import { brandSettings } from "@/settings/brand"
import { contentSettings } from "@/settings/content"
import { mediaSettings } from "@/settings/media"
import { newsletterSettings } from "@/settings/newsletter"
import { orderEmailSettings } from "@/settings/order-email"
import { seoSettings } from "@/settings/seo"
import { signalSettings } from "@/settings/signals"
import { visitorSettings } from "@/settings/visitors"

/**
 * Every shop is a record here, never code. The records are read from the file named by
 * STOREFRONTS_FILE. Records published from the operator dashboard take their place (published.ts).
 * Keys are never in the record: it names the environment variable.
 */
const path = z.string().regex(/^(\/[a-z0-9-]+)*$/, "a path such as /shop, or empty")
const country = z.string().regex(/^[a-z]{2}$/)
const language = z.enum(["en", "fr"])

export const storefrontSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  /** The address customers see. Links, redirects and search tags use it, never the Host header. */
  publicOrigin: z.url().refine((u) => new URL(u).origin === u, "an origin without a path"),
  publicPath: path,
  /** Host names that may carry this shop to the app. */
  hosts: z.array(z.string().min(1)).min(1),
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
  payments: z.array(z.object({ provider: z.string(), label: z.record(language, z.string()), hosts: z.array(z.string()).default([]) })).default([]),
  /** For a test shop with no way to pay: the basket and the checkout open all the same, and the last step says that nobody can pay. Only the server's file sets it. */
  tryCheckout: z.boolean().default(false),
  /** How customers may pay for delivery. Medusa sets the prices and where each choice is offered; this can only leave choices out. */
  delivery: z.object({
    /** The agreed fee with the order, the rider directly, or both: then the customer chooses. Picking up is always offered. */
    ways: z.array(z.enum(["order", "rider"])).min(1, "at least one way must stay on").default(["order", "rider"]),
    /** Only in these regions may the rider be paid. Left out, wherever Medusa offers it. */
    riderRegions: z.array(z.string().min(1)).min(1).optional(),
    /** Who brings goods of several sellers together: the short word its choices start with in Medusa. Only the server's file sets it. */
    mixedBy: z.string().regex(/^[a-z0-9]+$/).optional(),
  }).prefault({}),
  /** Address of a list of exchange rates, for local estimates only. */
  ratesUrl: z.url().optional(),
  brand: brandSettings,
  /** What staff changed in each theme, by the theme's name. Each theme keeps its own, so going back to one loses nothing. The theme checks them (src/themes/settings.ts). */
  themeSettings: z.record(z.string(), z.record(z.string(), z.union([z.string().max(500), z.number(), z.boolean()]))).default({}),
  seo: seoSettings,
  media: mediaSettings,
  signIn: authSettings,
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
  }).optional(),
  visitors: visitorSettings,
  orderEmails: orderEmailSettings,
  content: contentSettings,
  /** Sold, viewing now, customers, delivery the same day, opening times. All off until staff fill them in. */
  signals: signalSettings,
  /** Customers may review what they bought here, and approved reviews show. They need the operator dashboard. */
  reviews: z.boolean().default(false),
  /** Counts the way from a visit to an order, as totals of a day without anybody's data. The dashboard keeps them. */
  measure: z.boolean().default(false),
  /** Customers may type a discount code. Staff make the codes in Medusa. Only the server's file sets it: read docs/architecture/DISCOUNTS.md first. */
  discountCodes: z.boolean().default(false),
  /** Set by the app on a draft that is shown on the preview address. */
  preview: z.boolean().default(false),
}).superRefine((s, ctx) => {
  if (!s.languages.includes(s.defaultLanguage)) ctx.addIssue({ code: "custom", message: "defaultLanguage must be in languages" })
  for (const c of [...s.checkoutCountries, ...s.seo.indexedCountries]) if (s.excludedCountries.includes(c)) ctx.addIssue({ code: "custom", message: `${c} is excluded` })
})
export type Storefront = z.infer<typeof storefrontSchema>
export type Language = z.infer<typeof language>

export function parseStorefronts(json: unknown): Storefront[] {
  const list = z.array(storefrontSchema).min(1).parse(json)
  const seen = new Set<string>()
  for (const s of list) {
    for (const key of [`id ${s.id}`, ...s.hosts.map((h) => `address ${h}${s.publicPath}`)]) {
      if (seen.has(key)) throw new Error(`Two storefronts share the same ${key}`)
      seen.add(key)
    }
  }
  return list
}

type Live = {
  list?: Storefront[]; from: "file" | "dashboard" | "copy"
  /** The dashboard's own address, as it says itself. Only that one may show a draft in a frame. */
  dashboard?: string
  /** Asks the dashboard now, for somebody who looks at a draft. */
  refresh?: () => Promise<unknown>
}
/** On globalThis, because Next.js bundles the proxy and the pages apart and each would keep its own. */
export const live = ((globalThis as { __storefronts?: Live }).__storefronts ??= { from: "file" })

export function fromFile(): Storefront[] {
  const file = process.env.STOREFRONTS_FILE
  if (!file) throw new Error("STOREFRONTS_FILE is not set")
  return parseStorefronts(JSON.parse(readFileSync(file, "utf8")))
}
export const storefronts = (): Storefront[] => (live.list ??= fromFile())

export function storefront(id: string): Storefront | undefined {
  return storefronts().find((s) => s.id === id)
}

/** The quick stop, typed on the server: with any value here, no shop starts a payment. It can only close. Whoever paid already still gets their order. */
export const paymentsClosed = () => Boolean(process.env.PAYMENTS_CLOSED?.trim())

export const publicBase = (s: Storefront) => s.publicOrigin + s.publicPath

export function secret(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

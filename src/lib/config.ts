import { readFileSync } from "node:fs"
import { z } from "zod"

/**
 * Every shop is a record here, never code. The records are read from the file named by
 * STOREFRONTS_FILE. A later version reads them from the operator dashboard's database through the
 * same `storefronts()` call. Keys are never in the record: it names the environment variable.
 */
const path = z.string().regex(/^(\/[a-z0-9-]+)*$/, "a path such as /shop, or empty")
const country = z.string().regex(/^[a-z]{2}$/)
const language = z.enum(["en", "fr"])
const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/)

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
  medusa: z.object({ urlEnv: z.string(), publishableKeyEnv: z.string() }),
  defaultLanguage: language,
  languages: z.array(language).min(1),
  excludedCountries: z.array(country).default([]),
  /** Countries with no Medusa region of their own show this country's prices and can't pay. */
  priceCountry: country.optional(),
  /** Countries where customers may pay. Everything else can browse. */
  checkoutCountries: z.array(country).default([]),
  /** Countries that search engines may list. The rest work but are marked noindex. */
  indexedCountries: z.array(country).default([]),
  countryLanguages: z.record(country, z.array(language).min(1)).default({}),
  /** Medusa payment providers this shop may use, with the names customers see. */
  payments: z.array(z.object({ provider: z.string(), label: z.record(language, z.string()), hosts: z.array(z.string()).default([]) })).default([]),
  /** Address of a list of exchange rates, for local estimates only. */
  ratesUrl: z.url().optional(),
  brand: z.object({
    primary: colour, accent: colour, header: colour,
    logoUrl: z.url().optional(),
    phone: z.string().optional(), whatsapp: z.string().regex(/^\d+$/).optional(), email: z.email().optional(),
  }),
}).superRefine((s, ctx) => {
  if (!s.languages.includes(s.defaultLanguage)) ctx.addIssue({ code: "custom", message: "defaultLanguage must be in languages" })
  for (const c of [...s.checkoutCountries, ...s.indexedCountries]) if (s.excludedCountries.includes(c)) ctx.addIssue({ code: "custom", message: `${c} is excluded` })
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

let loaded: Storefront[] | undefined
export function storefronts(): Storefront[] {
  if (loaded) return loaded
  const file = process.env.STOREFRONTS_FILE
  if (!file) throw new Error("STOREFRONTS_FILE is not set")
  return (loaded = parseStorefronts(JSON.parse(readFileSync(file, "utf8"))))
}

export function storefront(id: string): Storefront | undefined {
  return storefronts().find((s) => s.id === id)
}

export const publicBase = (s: Storefront) => s.publicOrigin + s.publicPath

export function secret(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

import { z } from "zod"

const country = z.string().regex(/^[a-z]{2}$/)
const words = z.object({ title: z.string().min(1).optional(), description: z.string().min(1).optional() })

const inLanguages = (max: number) => z.partialRecord(z.enum(["en", "fr"]), z.string().trim().min(1).max(max)).default({})
/** What staff say about one list of products. Every part may be left out, and is then written from the products themselves. */
const list = z.object({
  kind: z.enum(["category", "collection", "brand"]),
  /** As in its address: /categories/<handle>, /collections/<handle> or /brands/<handle>. */
  handle: z.string().regex(/^[^\s/?#]+$/).max(200),
  /** The whole title in search results. {shop} and {country} are filled in. */
  title: inLanguages(120),
  description: inLanguages(300),
  /** Shown on the page above the products, in place of the category's own description. */
  intro: inLanguages(1500),
  /** The page still works, but search engines are told to leave it out. */
  hidden: z.boolean().default(false),
})
/** The rule for sending goods back, as search engines take it. It must say the same as the shop's page about returns. */
const returns = z.object({
  /** Countries the rule holds for. */
  countries: z.array(country).min(1),
  /** Days after delivery. 0: nothing can be sent back. */
  days: z.number().int().min(0).max(365),
  /** Who pays for sending it back. */
  paidBy: z.enum(["shop", "customer"]),
  how: z.array(z.enum(["mail", "store"])).min(1),
  /** The shop's own page that says it, such as returns for /pages/returns. */
  page: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60).optional(),
})
export type ListKind = z.infer<typeof list>["kind"]

/** What search engines and AI search may be offered, and what they are told. */
export const seoSettings = z.object({
  /** Countries that search engines may list. The rest work but are marked noindex. */
  indexedCountries: z.array(country).default([]),
  /** The language the catalogue's main words are written in. Left out, the shop's default language. */
  catalogueLanguage: z.enum(["en", "fr"]).optional(),
  /** The home page's title and description by language. {shop} and {country} are filled in. */
  home: z.partialRecord(z.enum(["en", "fr"]), words).default({}),
  /** One or two true sentences about the business, for structured data and llms.txt. */
  about: z.string().min(1).optional(),
  lists: z.array(list).max(2000).default([]),
  returns: returns.optional(),
  /** Proves to Bing and other engines of indexnow.org that news about this shop comes from the shop. Not a secret: it is served at /indexnow.txt. */
  indexNowKey: z.string().regex(/^[a-zA-Z0-9-]{8,128}$/).optional(),
}).prefault({}).superRefine((s, ctx) => {
  const keys = s.lists.map((l) => `${l.kind} ${l.handle}`)
  for (const k of new Set(keys.filter((k, i) => keys.indexOf(k) !== i))) ctx.addIssue({ code: "custom", message: `The search words for ${k} are there twice` })
})

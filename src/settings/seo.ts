import { z } from "zod"

const country = z.string().regex(/^[a-z]{2}$/)
const words = z.object({ title: z.string().min(1).optional(), description: z.string().min(1).optional() })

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
}).prefault({})

import { z } from "zod"

/** What search engines may be offered. */
export const seoSettings = z.object({
  /** Countries that search engines may list. The rest work but are marked noindex. */
  indexedCountries: z.array(z.string().regex(/^[a-z]{2}$/)).default([]),
}).prefault({})

import { z } from "zod"

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/)
/** How a shop looks and how customers reach it. */
export const brandSettings = z.object({
  primary: colour, accent: colour, header: colour,
  appName: z.string().max(30).optional(),
  icons: z.object({ "192": z.url(), "512": z.url(), maskable: z.url().optional() }).optional(),
  /** The brand's own pages elsewhere, for search engines. */
  sameAs: z.array(z.url()).default([]),
  logoUrl: z.url().optional(),
  phone: z.string().optional(), whatsapp: z.string().regex(/^\d+$/).optional(), email: z.email().optional(),
})

import { z } from "zod"

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/)
/** How a shop looks and how customers reach it. */
export const brandSettings = z.object({
  primary: colour, accent: colour, header: colour,
  /** A pair the platform ships (src/components/fonts.ts). "system" downloads nothing. */
  fonts: z.enum(["system", "mulish-worksans"]).default("system"),
  logoUrl: z.url().optional(),
  /** One line under the shop's name on the home page, by language. */
  tagline: z.partialRecord(z.enum(["en", "fr"]), z.string().max(160)).default({}),
  phone: z.string().optional(), whatsapp: z.string().regex(/^\d+$/).optional(), email: z.email().optional(),
})

import { z } from "zod"

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/)
/** How a shop looks and how customers reach it. */
export const brandSettings = z.object({
  primary: colour, accent: colour, header: colour,
  logoUrl: z.url().optional(),
  phone: z.string().optional(), whatsapp: z.string().regex(/^\d+$/).optional(), email: z.email().optional(),
})

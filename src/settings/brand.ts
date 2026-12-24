import { z } from "zod"
import { ownPicture, pictureSource } from "./picture"

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/)
/** How a shop looks and how customers reach it. */
export const brandSettings = z.object({
  primary: colour, accent: colour, header: colour,
  /** A pair the platform ships (src/components/fonts.ts). "system" downloads nothing. */
  fonts: z.enum(["system", "mulish-worksans"]).default("system"),
  appName: z.string().max(30).optional(),
  icons: z.object({ "192": z.url(), "512": z.url(), maskable: z.url().optional() }).optional(),
  /** One square picture for every size of the app icon. It comes before `icons`. */
  icon: ownPicture.optional(),
  /** The brand's own pages elsewhere, for search engines. */
  sameAs: z.array(z.url()).default([]),
  logoUrl: pictureSource.optional(),
  /** One line under the shop's name on the home page, by language. */
  tagline: z.partialRecord(z.enum(["en", "fr"]), z.string().max(160)).default({}),
  phone: z.string().optional(), whatsapp: z.string().regex(/^\d+$/).optional(), email: z.email().optional(),
})

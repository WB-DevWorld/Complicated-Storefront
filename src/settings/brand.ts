import { z } from "zod"
import { ownPicture, pictureSource } from "./picture"

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/)
/** The designs the platform ships. A new one is a name here and a theme in src/themes; Market has the usual pages (src/components/designs). */
export const DESIGNS = {
  market: "Market: a busy shop with many departments",
  studio: "Studio: soft and rounded, with large pictures",
  bloom: "Bloom: light and elegant, for beauty and care",
  volt: "Volt: bold and technical, for electronics",
  folio: "Folio: bold colour and square corners, for books",
  clay: "Clay: earthy and handmade, for pottery and crafts",
  atlas: "Atlas: clear and international, with every fact beside the product",
} as const
export type Design = keyof typeof DESIGNS
export const designNames = Object.keys(DESIGNS) as Design[]

/** The fonts the platform ships (src/components/fonts.ts). "system" downloads nothing. */
export const FONTS = {
  system: "The phone's own (fastest)",
  "mulish-worksans": "Mulish and Work Sans",
  "urbanist-worksans": "Urbanist and Work Sans",
  figtree: "Figtree",
  "instrument-cabin": "Instrument Sans and Cabin",
  "figtree-inter": "Figtree and Inter",
  "albert-sans": "Albert Sans",
  "plex-sans": "IBM Plex Sans",
} as const
export type Fonts = keyof typeof FONTS

/** What the shop calls the thing people fill, and the list of what they like. English only: French has one word for each. */
export const WORDS = { basket: "Basket and Saved", cart: "Cart and Wishlist" } as const

/** How a shop looks and how customers reach it. */
export const brandSettings = z.object({
  /** The whole look: layout, shapes and spacing. The colours, fonts and logo below work with every one. */
  design: z.enum(designNames).default("market"),
  primary: colour, accent: colour, header: colour,
  fonts: z.enum(Object.keys(FONTS) as Fonts[]).default("system"),
  words: z.enum(Object.keys(WORDS) as (keyof typeof WORDS)[]).default("basket"),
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

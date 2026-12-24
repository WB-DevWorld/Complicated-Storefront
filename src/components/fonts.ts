import { Albert_Sans, Cabin, Figtree, IBM_Plex_Sans, Instrument_Sans, Inter, Mulish, Urbanist, Work_Sans } from "next/font/google"
import type { Storefront } from "@/lib/config"

// Downloaded at build time and served by this app. Not preloaded: one build serves every shop, and
// a shop with another pair must not download these. Until they arrive the page uses a system font of the same width.
const heading = Mulish({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-heading" })
const round = Urbanist({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-heading" })
const oneHeading = Figtree({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-heading" })
const oneBody = Figtree({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-body" })
const instrument = Instrument_Sans({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-heading" })
const cabin = Cabin({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-body" })
const albertHeading = Albert_Sans({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-heading" })
const albertBody = Albert_Sans({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-body" })
const plexHeading = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-heading" })
const plexBody = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-body" })
const inter = Inter({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-body" })
const body = Work_Sans({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-body" })

const pairs: Record<Storefront["brand"]["fonts"], string> = {
  system: "",
  "mulish-worksans": `${heading.variable} ${body.variable}`,
  "urbanist-worksans": `${round.variable} ${body.variable}`,
  "instrument-cabin": `${instrument.variable} ${cabin.variable}`,
  "figtree-inter": `${oneHeading.variable} ${inter.variable}`,
  "albert-sans": `${albertHeading.variable} ${albertBody.variable}`,
  "plex-sans": `${plexHeading.variable} ${plexBody.variable}`,
  figtree: `${oneHeading.variable} ${oneBody.variable}`,
}
export const fontClass = (shop: Storefront) => pairs[shop.brand.fonts] || undefined

import { Figtree, Mulish, Work_Sans } from "next/font/google"
import type { Storefront } from "@/lib/config"

// Downloaded at build time and served by this app. Not preloaded: one build serves every shop, and
// a shop with another pair must not download these. Until they arrive the page uses a system font of the same width.
const heading = Mulish({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-heading" })
const body = Work_Sans({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-body" })
const round = Figtree({ subsets: ["latin", "latin-ext"], display: "swap", preload: false, variable: "--font-round" })

const pairs: Record<Storefront["brand"]["fonts"], string> = {
  system: "",
  figtree: `${round.variable} rounded`,
  "mulish-worksans": `${heading.variable} ${body.variable}`,
}
export const fontClass = (shop: Storefront) => pairs[shop.brand.fonts] || undefined

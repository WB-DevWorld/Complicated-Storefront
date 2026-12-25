import type { ReactNode } from "react"
import type { z } from "zod"
import type { HomeFacts } from "@/commerce/home"
import type { ProductFacts } from "@/commerce/product"
import type { Settings } from "./settings"

/**
 * What a theme gives the shop. The foundation hands each page its facts and the addresses of its
 * forms (src/commerce); the theme decides everything about how they look and where they stand.
 * A page that a theme leaves out is the usual one, so a theme can take over page by page.
 * The rules: docs/architecture/THEMES.md.
 */
export type Theme<S extends Settings = Settings> = {
  /** The default of the theme's settings.ts, which also has its line in themes/settings.ts. */
  settings: S
  Home?: (p: { facts: HomeFacts; settings: z.output<S> }) => ReactNode | Promise<ReactNode>
  Product?: (p: { facts: ProductFacts; settings: z.output<S> }) => ReactNode | Promise<ReactNode>
}
/** So that a theme's pages know the types of its own settings. */
export const theme = <S extends Settings>(t: Theme<S>) => t

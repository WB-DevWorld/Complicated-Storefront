import type { ReactNode } from "react"
import type { z } from "zod"
import type { BasketFacts } from "@/commerce/basket"
import type { CheckoutFacts } from "@/commerce/checkout"
import type { HomeFacts } from "@/commerce/home"
import type { ListFacts } from "@/commerce/list"
import type { ProductFacts } from "@/commerce/product"
import type { pageOf } from "@/components/content"
import type { place } from "@/lib/page"
import type { Settings } from "./settings"

/** A page the shop's staff wrote, by its name in the address. */
export type WrittenFacts = { w: ReturnType<typeof place>; name: string; page: NonNullable<ReturnType<typeof pageOf>> }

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
  /**
   * Categories, brands, collections, search and all products. Its filters, order and pages work without scripts, as
   * plain links and forms. The products stand on the shared card or on the theme's own, always with the shared basket
   * button, quick view, saved list and comparison. `facts.found.products` are whole products with trade prices, so they
   * stay on the server: hand a browser component only the few values it shows.
   */
  List?: (p: { facts: ListFacts; settings: z.output<S> }) => ReactNode | Promise<ReactNode>
  Product?: (p: { facts: ProductFacts; settings: z.output<S> }) => ReactNode | Promise<ReactNode>
  /** The basket, also while it is empty. Show `facts.error` in a `<Notice>`, every notice of a line, and what `facts.basket.told` says. */
  Basket?: (p: { facts: BasketFacts; settings: z.output<S> }) => ReactNode | Promise<ReactNode>
  /**
   * The three steps before paying, one at a time: `facts.step` says which. A theme draws all three. It decides how they
   * look, never what happens: the order of the steps, the addresses of the forms and the names of their fields are
   * the foundation's, hidden fields are sent as they are, and every form works without scripts.
   */
  Checkout?: (p: { facts: CheckoutFacts; settings: z.output<S> }) => ReactNode | Promise<ReactNode>
  /** Delivery, returns, help and the like. What staff put under the text (`page.parts`) follows by itself. */
  Written?: (p: { facts: WrittenFacts; settings: z.output<S> }) => ReactNode | Promise<ReactNode>
}
/** So that a theme's pages know the types of its own settings. */
export const theme = <S extends Settings>(t: Theme<S>) => t

import type { ReactNode } from "react"
import type { z } from "zod"
import type { BasketFacts } from "@/commerce/basket"
import type { CheckoutFacts } from "@/commerce/checkout"
import type { FrameFacts } from "@/commerce/frame"
import type { HomeFacts } from "@/commerce/home"
import type { ListFacts } from "@/commerce/list"
import type { ProductFacts } from "@/commerce/product"
import type { ArticleCards } from "@/components/articles"
import type { ProductsProps } from "@/components/catalogue/product-card"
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

/**
 * Small parts of a theme for pages that every theme shares: articles, the start of a search, and what staff put under a page.
 * They are the default of the theme's parts.tsx, apart from the theme itself, so that an article doesn't bring the product
 * page along. What it leaves out is the usual one.
 */
export type Parts = {
  /** A list of articles, on their own pages and on the home page. */
  Stories?: typeof ArticleCards
  /**
   * Products on the theme's own card, wherever products stand: rows, lists, saved products, texts, the account. `<Products>`
   * from components/catalogue/product-card.tsx draws it, so a page needn't know. Try it with `rail` and without.
   */
  Products?: (p: ProductsProps) => ReactNode | Promise<ReactNode>
  /** The heading of a row of products: an h2. */
  Title?: (p: { id?: string; children: string }) => ReactNode
  /** On the search page before anything is searched for: the main categories. */
  Shelf?: (p: { w: ReturnType<typeof place> }) => ReactNode | Promise<ReactNode>
  /** On a page of the staff's: how many products a row has, how many categories get a row, and how many articles it shows. */
  many?: number; rails?: number; stories?: number
}

type FramePart<S extends Settings> = (p: { facts: FrameFacts; settings: z.output<S> }) => ReactNode | Promise<ReactNode>
/**
 * What stands around every page. It is the default of the theme's frame.tsx, apart from the theme itself: it is loaded for
 * every page, and what the theme's pages need in the browser must not come with it. A part left out is the usual one.
 */
export type Frame<S extends Settings = Settings> = {
  settings: S
  /**
   * From the link that skips to the page down to the menu that opens. It draws `<ShopNotice>` first, the shop's own menus
   * (`facts.nav.bar` and `facts.nav.side`), the search, the ways to the basket and to another country, and a menu
   * with the id "menu" that opens without scripts (`<Menu>`).
   */
  Header?: FramePart<S>
  /** `facts.nav.foot` holds staff's own columns, which stand in place of the theme's lists of links. Say how to reach the shop too. */
  Footer?: FramePart<S>
  /** The bar at the thumb, a `nav` with the class "dock": styles/shell.css hides it on wide screens, and where a page has a bar of its own. */
  Dock?: FramePart<S>
  /** Between a page and the newsletter. */
  Closing?: FramePart<S>
}
export const frame = <S extends Settings>(f: Frame<S>) => f

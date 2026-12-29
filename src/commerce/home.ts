import { menuCategories, tree } from "@/components/catalogue/tree"
import { said } from "@/components/content"
import { branch, collections, countOfEach, firstOfEach, listing } from "@/lib/catalogue"
import { type Category, type Collection, market, type Product, type Region } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import type { Section } from "@/settings/content"

/** A row of products with its name and the page it leads to. The products are asked for only when the row is drawn. */
export type Row = { name: string; href: string; products: () => Promise<Product[]> }
/** The rows a page can have, each with at most `many` products that are in stock, newest first. */
export function rowsOf({ w, region, all, sets }: { w: ReturnType<typeof place>; region: Region; all: Category[]; sets: Collection[] }, many: number) {
  const { shop, lang, path } = w
  const row = (name: string, tail: string, ask: { categoryIds?: string[]; collectionId?: string }): Row => ({ name, href: path + tail,
    products: async () => (await listing(shop, region, { ...ask, filters: { inStock: true }, sort: "newest", limit: many, offset: 0 })).products })
  const ofCategory = (c: Pick<Category, "id" | "name" | "handle">, title = c.name) => row(title, `/categories/${c.handle}`, { categoryIds: branch(all, c.id) })
  return {
    ofCategory,
    newest: () => row(w.t.newest, "/products", {}),
    /** The row of a category or a collection that staff put on the page. Nothing when there is no such one any more. */
    ofPart: (part: Section): Row | undefined => {
      if (part.kind === "category") { const c = all.find((x) => x.handle === part.handle); return c && ofCategory(c, said(shop, part.title, lang)?.words) }
      const c = part.kind === "collection" ? sets.find((x) => x.handle === part.handle) : undefined
      return c && part.kind === "collection" ? row(said(shop, part.title, lang)?.words ?? c.title, `/collections/${c.handle}`, { collectionId: c.id }) : undefined
    },
  }
}

/**
 * Everything a country's home page can show: what staff arranged is in `w.shop.content.home`, and
 * here is what the shop sells. A view decides which of it stands where, and how much of it.
 */
export async function homeFacts(w: ReturnType<typeof place>) {
  const { shop, country } = w
  const [m, rates, all, sets] = await Promise.all([market(shop, country), ratesFor(shop), menuCategories(shop),
    shop.content.home.some((p) => p.kind === "collection") ? collections(shop).catch(() => []) : []])
  return {
    w,
    /** Null where the shop has no prices for this country, and so no products. */
    region: m?.region ?? null,
    canPay: Boolean(m?.canPay),
    /** What a row of products needs to print its prices. */
    selling: m && { w, currency: m.region.currency_code, rates },
    /** Every category, and the first level with what is below it. */
    all, top: tree(all),
    /** The collections, only when staff put one on the page. */
    sets,
    /** What is in stock, newest first, with the makers that have most of it. */
    newest: async (limit: number) => m && listing(shop, m.region, { sort: "newest", filters: { inStock: true }, limit, offset: 0 }),
    /** Rows of products for `<Shelf>` or a row of the theme's own. Null where nothing can be sold. */
    rows: (many: number) => m && rowsOf({ w, region: m.region, all, sets }, many),
    /** For some of the categories: one product of each, for its picture, and how many products it has. `pictured`: only products with a picture, and the same one twice rather than none. */
    faces: async (kinds: Pick<Category, "id">[], pictured = false) => {
      const groups = m ? kinds.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) })) : []
      if (!m || !groups.length) return { examples: new Map<string, Product>(), counts: new Map<string, number>() }
      const [examples, counts] = await Promise.all([firstOfEach(shop, m.region, groups, pictured), countOfEach(shop, m.region, groups)])
      return { examples, counts }
    },
  }
}
export type HomeFacts = Awaited<ReturnType<typeof homeFacts>>

import type { Article } from "@/lib/articles"
import { byHandle } from "@/lib/catalogue"
import { market, type Product } from "@/lib/medusa"
import type { place } from "@/lib/page"

/** The first product an article is about, where it can be bought in this country: for its picture on the article's card. Never a reason to lose the page. */
export async function productIn({ shop, country }: ReturnType<typeof place>, article: Article): Promise<Product | undefined> {
  const m = article.products.length ? await market(shop, country).catch(() => null) : null
  return m ? (await byHandle(shop, m.region, article.products.slice(0, 1)))[0] : undefined
}

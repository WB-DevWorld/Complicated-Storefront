import { categories, inUse, listing } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { money } from "@/lib/money"
import { type Params, where } from "@/lib/page"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"

const PRODUCTS = 6, CATEGORIES = 3, SHORTEST = 2, LONGEST = 100
const simple = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

/** The first products and categories for what somebody has typed so far. The same search as the search page. */
export async function GET(request: Request, { params }: { params: Params }) {
  const w = await where(params), { shop, country, lang, t, path } = w
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, LONGEST)
  const answer = (body: { count: number; categories: { name: string; href: string }[]; products: object[] }) => Response.json(body, { headers: { "cache-control": "private, no-store", "x-robots-tag": "noindex" } })
  const m = q.length < SHORTEST ? null : await market(shop, country)
  if (!m) return answer({ count: 0, categories: [], products: [] })
  const [found, all, used] = await Promise.all([listing(shop, m.region, { q, limit: PRODUCTS, offset: 0 }), categories(shop), inUse(shop, m.region)])
  const typed = simple(q).split(/\s+/)
  return answer({
    count: found.count,
    // A category fits when each word typed begins one of its words.
    categories: all.filter((c) => used.categories.has(c.id) && typed.every((x) => simple(c.name).split(/[^\p{L}\p{N}]+/u).some((y) => y.startsWith(x)))).sort((a, b) => a.name.length - b.name.length).slice(0, CATEGORIES)
      .map((c) => ({ name: c.name, href: `${path}/categories/${encodeURIComponent(c.handle)}` })),
    products: found.products.map((p) => {
      const prices = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? []), low = Math.min(...prices)
      return {
        name: productWords(p, country, lang).title, href: `${path}/products/${encodeURIComponent(p.handle)}`, picture: picturesOf(p, null, shop)[0],
        price: prices.length ? `${Math.max(...prices) > low ? `${t.from} ` : ""}${money(low, m.region.currency_code, lang)}` : t.noPrice,
      }
    }),
  })
}

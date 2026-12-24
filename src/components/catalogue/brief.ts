import type { Product, Region } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"

/** A product in one line, for lists that a script draws. The price is in words, and one everybody gets. */
export function brief({ shop, country, lang, t, path }: ReturnType<typeof place>, region: Region, p: Product) {
  const prices = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? []), low = Math.min(...prices)
  return {
    name: productWords(p, country, lang).title, href: `${path}/products/${encodeURIComponent(p.handle)}`, picture: picturesOf(p, null, shop)[0],
    price: prices.length ? `${Math.max(...prices) > low ? `${t.from} ` : ""}${money(low, region.currency_code, lang)}` : t.noPrice,
  }
}
export type Brief = ReturnType<typeof brief>

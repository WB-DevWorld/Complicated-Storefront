import Link from "next/link"
import type { Selling } from "@/commerce/card"
import { Pending } from "@/components"
import type { Product } from "@/lib/medusa"
import { money } from "@/lib/money"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"

export const PICKED = 3
export const coverOf = (w: Selling["w"], p?: Product) => p && picturesOf(p, null, w.shop)[0]
/** A small cover with its name and price, in the short lists of the home page and of the open menu. */
export function Pick({ p, selling: { w, currency } }: { p: Product; selling: Selling }) {
  const amounts = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? [])
  return <li><Link href={`${w.path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
    <Picture picture={coverOf(w, p)} alt="" sizes="7rem" />
    <span className="told"><span className="name">{productWords(p, w.country, w.lang).title}</span>
      {amounts.length > 0 && <span>{amounts.some((a) => a !== amounts[0]) && <span className="soft">{w.t.from} </span>}<span className="price">{money(Math.min(...amounts), currency, w.lang)}</span></span>}</span>
    <Pending />
  </Link></li>
}

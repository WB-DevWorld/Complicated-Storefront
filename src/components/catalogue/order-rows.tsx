import Link from "next/link"
import { shownCode } from "@/lib/catalogue"
import type { Product, Variant } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import type { place } from "@/lib/page"
import { productWords } from "@/seo/words"
import { mostOf } from "./offer"

/** Many products at once with today's price and a box for how many, for a form that goes to `basket/add`. */
export function OrderRows({ w: { country, lang, path, t }, currency, list }: { w: ReturnType<typeof place>; currency: string; list: { p: Product; v: Variant; quantity?: number }[] }) {
  return <table>
    <thead><tr><th scope="col">{t.product}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
    <tbody>{list.map(({ p, v, quantity }) => {
      const title = productWords(p, country, lang).title, name = p.variants.length > 1 ? `${title}, ${v.title}` : title, amount = v.calculated_price!.calculated_amount
      const best = quantitySteps(v.prices, currency).filter((x) => x.amount < amount).sort((a, b) => a.amount - b.amount || a.from - b.from)[0]
      return <tr key={v.id}><td><Link href={`${path}/products/${encodeURIComponent(p.handle)}?v=${encodeURIComponent(v.id)}`} prefetch={false}>{name}</Link>{shownCode(v) && <div className="soft">{shownCode(v)}</div>}</td>
        <td>{money(amount, currency, lang)}{best && <div><span className="bulk">{money(best.amount, currency, lang)} {t.bulkFrom} {best.from}{best.to === null ? "+" : ` – ${best.to}`}</span></div>}</td>
        <td><input type="number" name={`q.${v.id}`} aria-label={`${t.quantity}, ${name}`} min={0} max={mostOf(v)} inputMode="numeric" placeholder="0" defaultValue={quantity} />
          {quantity !== undefined && quantity > mostOf(v) && <div className="short">{t.onlyLeft} {mostOf(v)}</div>}</td></tr>
    })}</tbody></table>
}

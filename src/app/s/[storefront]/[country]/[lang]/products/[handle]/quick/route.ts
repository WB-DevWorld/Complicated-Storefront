import { ownPrices } from "@/auth/trade"
import { mostOf, sale, sellable } from "@/components/catalogue/offer"
import { pick } from "@/components/catalogue/choices"
import { extrasOf } from "@/commerce/extras"
import { authorsOf, brandOf, shownCode } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import { market, product } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { about, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { sendTo } from "@/lib/seller"
import { picturesOf } from "@/media/pictures"
import { clip, plain, productWords } from "@/seo/words"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }> }
const TEXT = 220, PICTURES = 6

/** What the quick view shows, ready to read: prices arrive as words, and never one meant for somebody else. */
async function quick({ params }: Props) {
  const w = await where(params), { shop, country, lang, t, path } = w
  const [m, rates] = await Promise.all([market(shop, country), ratesFor(shop)])
  const handle = decodeURIComponent((await params).handle)
  const found = m && (await product(shop, m.region.id, handle))
  if (!m || !found) return null
  const p = (await ownPrices(shop, m.region, [found]))[0]!
  const currency = m.region.currency_code, words = productWords(p, country, lang)
  const able = new Set(sellable(shop, currency, p).map((v) => v.id)), goes = m.canPay ? sendTo(shop, country, p) : "yes"
  const { inStock, outOfStock, noPrice, choices, quantity, fewer, more, add, buyNow, wholePage } = t
  return {
    title: words.title, handle, brand: authorsOf(p)?.names.join(", ") ?? brandOf(p), text: extrasOf(p, country, lang).summary ?? clip(plain(words.description), TEXT), canPay: m.canPay && goes === "yes", kind: p.categories?.at(-1)?.name ?? null, pictures: picturesOf(p, null, shop).slice(0, PICTURES), note: !m.canPay ? t.noCheckout : goes === "yes" ? null : `${goes === "ask" ? t.askFirst : t.notSent} ${countryName(country, lang)}.`, action: `${path}/basket/add`,
    first: pick(p.variants, undefined)?.id ?? "",
    kinds: p.variants.map((v) => {
      const amount = v.calculated_price?.calculated_amount, off = sale(v)
      return {
        id: v.id, name: v.title, code: shownCode(v) ?? null, able: able.has(v.id), max: mostOf(v), picture: picturesOf(p, v, shop)[0],
        price: amount === undefined ? null : money(amount, currency, lang), was: off && money(off.was, currency, lang), local: amount === undefined ? null : about(rates, amount, currency, country, lang),
        steps: quantitySteps(v.prices, currency).filter((s) => amount !== undefined && s.amount < amount).map((s) => `${money(s.amount, currency, lang)} ${t.bulkFrom} ${s.from}${s.to === null ? "+" : ` – ${s.to}`}`),
      }
    }),
    words: { inStock, outOfStock, noPrice, choices, quantity, fewer, more, add, buyNow, wholePage, about: t.about, priceBefore: t.priceBefore, code: t.code, category: t.category, prev: t.prev, next: t.nextPage, pictures: t.pictures },
  }
}
export type Quick = NonNullable<Awaited<ReturnType<typeof quick>>>

export async function GET(_: Request, props: Props) {
  const found = await quick(props)
  return Response.json(found ?? {}, { status: found ? 200 : 404, headers: { "cache-control": "private, no-store", "x-robots-tag": "noindex" } })
}

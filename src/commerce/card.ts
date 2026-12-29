import { isPackChoice, specifications } from "@/components/catalogue/facts"
import { inStock, offered, sale } from "@/components/catalogue/offer"
import { isColour, plainColour } from "@/components/catalogue/swatch"
import { authorsOf, brandOf, shownCode } from "@/lib/catalogue"
import { stateOf } from "@/lib/condition"
import { isAvailable, market, type Product } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { about, type place } from "@/lib/page"
import type { Rates } from "@/lib/rates"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { kindOf } from "./extras"

export type Selling = { w: ReturnType<typeof place>; currency: string; rates: Rates | null }
/** So many specifications have room on a card. */
const SPECS = 4

/** What a shopper can choose and the first specifications. */
function few(p: Product, t: Selling["w"]["t"]) {
  const chosen = p.variants.length < 2 ? [] : (p.options ?? []).filter((o) => !isPackChoice(o.title)).map((o) => ({ name: o.title, value: [...new Set(p.variants.flatMap((v) => v.options?.find((x) => x.option_id === o.id)?.value ?? []))].join(", ") }))
  return [...chosen, ...specifications(p, t).flatMap((g) => g.specs)].filter((x) => x.value).slice(0, SPECS)
}

/**
 * Everything a product's card in a list says, for whichever design draws it, with prices ready to print.
 * `version` is the one a filter means: the card shows and opens it. Its price is still the product's lowest.
 */
export function cardFacts(p: Product, { w, currency, rates, canPay, version }: Selling & { canPay: boolean; version?: string }) {
  const { shop, country, lang, t, path } = w, print = (n: number) => money(n, currency, lang)
  const priced = p.variants.filter((v) => v.calculated_price).sort((a, b) => a.calculated_price!.calculated_amount - b.calculated_price!.calculated_amount)
  const low = priced[0], amount = low?.calculated_price?.calculated_amount, off = sale(low)
  const step = quantitySteps(low?.prices, currency).sort((a, b) => a.amount - b.amount || a.from - b.from)[0]
  const page = `${path}/products/${encodeURIComponent(p.handle)}`
  // Only the colours somebody can have now.
  const colours = (p.options ?? []).filter((o) => isColour(o.title)).flatMap((o) => [...new Set(p.variants.filter(isAvailable).flatMap((v) => v.options?.find((x) => x.option_id === o.id)?.value ?? []))])
  return {
    /** Medusa's own record, for the shared parts that take one. A card prints from the fields below. */
    product: p, id: p.id,
    title: productWords(p, country, lang).title,
    /** The product's page, and the same with the version that is meant. */
    page, href: version ? `${page}?v=${encodeURIComponent(version)}` : page,
    pictures: picturesOf(p, p.variants.find((v) => v.id === version), shop),
    /** The brand. Books are chosen by who wrote them, so there it is the authors. */
    maker: authorsOf(p)?.names.join(", ") ?? brandOf(p),
    /** The nearest category's name. */
    kind: p.categories?.at(-1)?.name,
    /** Undefined when the product has no price here: the card says so (`t.noPrice`). */
    price: amount === undefined ? undefined : {
      now: print(amount),
      /** Another version costs more, so the price needs "from" before it. */
      from: priced.at(-1)!.calculated_price!.calculated_amount > amount,
      was: off ? print(off.was) : undefined, percent: off && off.off > 0 ? off.off : undefined,
      /** What the price is for, such as "pair". Undefined for goods sold by the piece. */
      unit: kindOf(low, lang).unit,
      /** This business has a price of its own. */
      yours: low?.public_amount !== undefined,
      local: about(rates, amount, currency, country, lang) ?? undefined,
      /** The lowest price for buying more, and for how many pieces. */
      step: step && step.amount < amount ? { price: print(step.amount), pieces: step.to === null ? `${step.from}+` : `${step.from} – ${step.to}` } : undefined,
    },
    /** What state goods are in that are not new, in the shop's words. */
    condition: stateOf(p)?.said,
    /** Whether a card may say "In stock": somebody sells it here and has it. */
    inStock: inStock(shop, currency, p),
    /** Nobody has any of it. */
    gone: p.variants.length > 0 && !p.variants.some(isAvailable),
    /** The versions that can be ordered here now, for `<AddOrChoose>`. Empty when nobody can order it. */
    kinds: canPay ? offered(shop, country, currency, p) : [],
    /** The code, while there is only one version to have one. */
    code: p.variants.length === 1 ? shownCode(p.variants[0]!) : undefined,
    /** All colours somebody can have now, and those of them that a dot can show. */
    colours: { all: colours, plain: colours.filter(plainColour) },
    /** What can be chosen and the first specifications, asked for only by a card with room for them. */
    specs: () => few(p, t),
  }
}
export type CardFacts = ReturnType<typeof cardFacts>

/** The cards of a list. `versions`: the version to show and open, by the product's id, where a filter means one. */
export async function cardsOf(list: Product[], selling: Selling, versions?: Map<string, string>): Promise<CardFacts[]> {
  const canPay = (await market(selling.w.shop, selling.w.country))?.canPay ?? false
  return list.map((p) => cardFacts(p, { ...selling, canPay, version: versions?.get(p.id) }))
}

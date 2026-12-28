import { notFound } from "next/navigation"
import { ownPrices } from "@/auth/trade"
import { choices, pick } from "@/components/catalogue/choices"
import { attachments, isPackChoice, piecesIn, specifications } from "@/components/catalogue/facts"
import { mostOf, sale, sellable } from "@/components/catalogue/offer"
import { menuCategories, trail, tree } from "@/components/catalogue/tree"
import { sellerOf } from "@/lib/all-stores"
import { brandHandle, brandOf, listing, shownCode, type Scope } from "@/lib/catalogue"
import { countryName, localCurrency } from "@/lib/countries"
import { isAvailable, market, product, type Product, sellsIn } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { about, one, type Search, where } from "@/lib/page"
import { dated, ratesFor } from "@/lib/rates"
import { mayWrite, ratingOf } from "@/lib/reviews"
import { placeOn, collected, sellerFor, sendTo, soldAs } from "@/lib/seller"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { noticesOf } from "./notices"
import { guideFor, withoutGuide } from "./size-guide"
import { unitPrice } from "./unit-price"
import { wholesaleFrom, wholesaleLink, withWholesale } from "./wholesale"

type Params = Promise<{ storefront: string; country: string; lang: string; handle: string }>
/** So few are left that the page says how many. */
const FEW = 5
/** As many kinds as one form of the basket takes. */
const KINDS = 100
/** Others of its kind that a page may ask for. */
const NEAR = 12

/** The product at this address, or "not found". The page's title and its body both ask, and Medusa is asked once. */
export async function findProduct(params: Params) {
  const w = await where(params)
  const m = await market(w.shop, w.country)
  const handle = decodeURIComponent((await params).handle)
  const p = m && (await product(w.shop, m.region.id, handle))
  if (!m || !p) notFound()
  return { ...w, m, p, handle }
}

/** A product asked for in a country where nothing is sold, but sold in another: a link that somebody was sent. */
export async function elsewhere(params: Params) {
  const w = await where(params)
  if (await market(w.shop, w.country)) return null
  const handle = decodeURIComponent((await params).handle)
  for (const c of await sellsIn(w.shop)) {
    const there = await market(w.shop, c), p = there && (await product(w.shop, there.region.id, handle))
    if (p) return { w, title: productWords(p, w.country, w.lang).title, tail: `/products/${encodeURIComponent(handle)}` }
  }
  return null
}

/** By how many percent `now` is below `one`, to a tenth. Undefined when that is nothing. */
export function lower(one: number, now: number, lang: string) {
  const part = Math.round((1 - now / one) * 1000)
  return part > 0 ? (part / 1000).toLocaleString(lang, { style: "percent", maximumFractionDigits: 1 }) : undefined
}

/**
 * Everything a product page says and does, for whichever design draws it: words, prices ready to
 * print, and the addresses its forms go to. Nothing in here has a class name, a colour or a place on the page.
 */
export async function productFacts(params: Params, search: Search) {
  const { m, p: found, handle, ...w } = await findProduct(params)
  const { shop, country, lang, t, path } = w
  const p = (await ownPrices(shop, m.region, [found]))[0]!
  const s = await search
  const [rates, all] = await Promise.all([ratesFor(shop), menuCategories(shop)])
  const currency = m.region.currency_code, here = `${path}/products/${encodeURIComponent(handle)}`
  const asked = one(s.v), v = pick(p.variants, asked), amount = v?.calculated_price?.calculated_amount
  const print = (n: number) => money(n, currency, lang)
  const off = sale(v), pieces = piecesIn(v), words = productWords(p, country, lang), brand = brandOf(p), seller = sellerFor(shop, currency, p, v)
  // Only in a shop with several sellers. Another business is known only there, by its place.
  const who = await sellerOf(shop, currency, p, v), soldBy = (placeOn(shop, p) && soldAs(shop, currency, p, v)) || (seller.name ?? who?.name)
  const goes = m.canPay ? sendTo(shop, country, p) : "yes"
  // Nobody sells it here, or it may not leave the country: it is shown, and can't be ordered.
  const canBuy = m.canPay && goes === "yes", inStock = Boolean(v && isAvailable(v) && seller.sold)
  const left = v?.manage_inventory && !v.allow_backorder ? v.inventory_quantity ?? 0 : undefined
  const each = amount === undefined ? undefined : unitPrice(p, v, amount)
  const local = amount === undefined ? null : about(rates, amount, currency, country, lang)
  // The longest way down the tree says most about the product.
  const way = (p.categories ?? []).map((c) => trail(tree(all), c.handle)).sort((a, b) => b.length - a.length)[0] ?? []
  // Others of its kind, or of its brand while it is in no category.
  const maker = brand && brandHandle(brand), near: Scope | null = way.length ? { categoryIds: [way.at(-1)!.id] } : brand ? { brands: [brand] } : null
  const steps = quantitySteps(v?.prices, currency, off ? amount : undefined), single = steps.find((x) => x.from === 1)?.amount
  const bulk = withWholesale(steps, wholesaleFrom(v)), apart = bulk.at(-1)?.wholesale ? wholesaleLink(w, v!.id, bulk.at(-1)!.from) : null
  const kinds = canBuy ? sellable(shop, currency, p).slice(0, KINDS) : []
  const groups = choices(p, v), sized = guideFor(p, groups)
  return {
    w, selling: { w, currency, rates }, region: m.region,
    /** Medusa's own record, for the shared parts that take one. A page prints from the fields below. */
    product: p, id: p.id, handle, here,
    /** The same with everybody's prices, for search engines. A business's own price never goes there. */
    publicProduct: found,
    /** The kind that is chosen. */
    variant: v?.id,
    /**
     * A code for `<Notice>`: the last form that failed, or a link to a kind that is gone. Medusa gives a kind a new
     * number when it is made again, so an old link must never show another kind without saying so.
     */
    error: one(s.error) ?? (asked && v?.id !== asked ? "kind_gone" : undefined),
    title: words.title, description: words.description, code: v && shownCode(v),
    brand: brand ? { name: brand, handle: maker || undefined, href: maker ? `${path}/brands/${maker}` : undefined } : undefined,
    way: way.map((c) => ({ name: c.name, handle: c.handle })),
    pictures: picturesOf(p, v, shop),
    /** Undefined when the product has no price here. */
    price: amount === undefined ? undefined : {
      now: print(amount), was: off ? print(off.was) : undefined, percent: off && off.off > 0 ? off.off : undefined,
      /** What everybody else pays, when this business has a price of its own. */
      everybody: v?.public_amount === undefined ? undefined : print(v.public_amount),
      /** What a litre or a kilo costs, ready to print. Every design shows it under the price. */
      unit: each && `${print(each.amount)} ${t[each.per]}`,
      pack: pieces ? { pieces, each: print(amount / pieces) } : undefined,
      local: local && rates ? { amount: local, at: `${dated(rates, currency, localCurrency(country)!).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC` } : undefined,
    },
    /** What one costs when more are bought. On a pack the steps count packs, and the price of one piece stands beside it. `less` is how much lower that is than the price of one, ready to print, where it is lower. `ask` stands in the row where wholesale begins, and leads to asking for a price. */
    steps: (apart ? bulk : steps).map(({ from, to, amount: a }) => ({ ask: to === null && apart ? apart : undefined, from, to, pieces: to === null ? `${from} ${t.andMore}` : from === to ? `${from}` : `${from} – ${to}`, price: print(a) + (pieces ? ` (${print(a / pieces)} ${t.forOne})` : ""), less: single === undefined ? undefined : lower(single, a, lang) })),
    /** What the steps count and price: packs, or pieces. */
    stepWords: { pieces: pieces ? t.packs : t.pieces, priceEach: pieces ? t.pricePack : t.priceEach },
    /** Who sells it, as Medusa writes it: the delivery panel shows only what that company offers. */
    company: seller.code,
    /** The place of another business that sells it here, null for the shop's own goods. Undefined where only one sells. */
    place: placeOn(shop, p),
    /** Nobody brings it: the customer comes for it. */
    collect: collected(shop, p),
    stock: v && { yes: inStock, left: inStock && left !== undefined && left <= FEW ? left : undefined, seller: soldBy, /** The page about that seller, in a shop with several. */ sellerPage: who ? `${path}/sellers/${who.handle}` : undefined },
    /** `guide`: the measures of each size, beside the choice they belong to (components/catalogue/values.tsx). */
    choices: groups.map((g, i) => ({ guide: sized?.group === i ? sized.guide : undefined, title: isPackChoice(g.title) ? t.packSize : g.title ?? t.choices, option: g.title, chosen: g.chosen, values: g.values.map((c) => ({ ...c, href: `${here}?v=${c.variant}` })) })),
    /** The form that puts it in the basket: `variant`, `handle` and `quantity`, and `now` = 1 to go straight to checkout. Undefined when it can't be bought. */
    buy: v && amount !== undefined && inStock && canBuy ? { action: `${path}/basket/add`, variant: v.id, handle, max: mostOf(v) } : undefined,
    /** Several kinds in one form: `handle`, and `q.<id>` for how many of each. Empty with fewer than two. */
    several: kinds.length > 1 ? kinds.map((x) => ({ id: x.id, title: x.title, price: print(x.calculated_price!.calculated_amount), max: mostOf(x) })) : [],
    /** Where a form for the basket goes. */
    add: `${path}/basket/add`,
    canPay: m.canPay, canBuy,
    /** Why it can't be ordered to this country, in the shop's words. */
    refused: goes === "yes" ? undefined : `${goes === "ask" ? t.askFirst : t.notSent} ${countryName(country, lang)}.`,
    ask: shop.brand.whatsapp ? `https://wa.me/${shop.brand.whatsapp}?${new URLSearchParams({ text: `${t.askAbout} ${words.title}${v && shownCode(v) ? ` (${shownCode(v)})` : ""} ${w.url}/products/${encodeURIComponent(handle)}` })}` : undefined,
    /** What to know before buying. Every design shows all of them, before its button for the basket (components/catalogue/heed.tsx). */
    notices: noticesOf(p, t),
    specs: specifications(sized ? withoutGuide(p) : p, t), files: attachments(p, "documents"), videos: attachments(p, "videos"),
    rating: ratingOf(shop, p.id), review: mayWrite(shop) ? `${here}/review` : undefined,
    /** Others of its kind, asked for only when a page wants them. Never a reason to lose the page. */
    related: near && ((most = NEAR) => besides(near, most)),
    /** The shop's newest that can be bought here, for a product that has no others of its kind. */
    newest: (most = NEAR) => besides({}, most),
  }
  async function besides(scope: Scope, most: number): Promise<Product[]> {
    const found = await listing(shop, m.region, { ...scope, filters: { inStock: true }, sort: "newest", limit: NEAR + 1, offset: 0 }).catch(() => null)
    return found?.products.filter((x) => x.id !== p.id).slice(0, most) ?? []
  }
}
export type ProductFacts = Awaited<ReturnType<typeof productFacts>>

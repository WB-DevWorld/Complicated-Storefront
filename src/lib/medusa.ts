import { cache } from "react"
import { decidedFor, waysToPay } from "./abroad"
import { type Buyer, buyerNote, buyerOf } from "./buyer"
import { inFile, live, secret, type Storefront } from "./config"
import { factsFor } from "./delivery-facts"
import { PRICES, remember } from "./keep"
import type { RawPrice } from "./money"
import { readAnswer } from "./signs"

export class Refused extends Error {
  /** `code` is Medusa's fixed word for the reason, where it has one. Its messages may be worded anew. */
  constructor(readonly status: number, readonly type: string, message: string, readonly code = "") { super(message) }
}
/** Medusa did not answer. Not the same as a refusal: what we asked for may have happened. */
export class NoAnswer extends Error {}

export type Region = { id: string; currency_code: string; countries: { iso_2: string }[]; metadata?: Record<string, unknown> | null }
export type Variant = {
  id: string; title: string; sku: string | null; ean?: string | null; upc?: string | null; barcode?: string | null; thumbnail?: string | null; metadata?: Record<string, unknown> | null; inventory_quantity?: number; variant_rank?: number | null
  options?: { value: string; option_id?: string }[]; manage_inventory: boolean; allow_backorder: boolean
  calculated_price?: { calculated_amount: number; currency_code: string; original_amount?: number | null; calculated_price?: { price_list_type?: string | null } | null }; prices?: RawPrice[]
  /** What everybody pays, when the signed-in customer has a price of their own. See src/auth/trade.ts. */
  public_amount?: number
  /** `prices` holds this customer's own quantity prices, not everybody's. */
  own_steps?: true
}
export type Product = {
  id: string; title: string; subtitle?: string | null; handle: string; description: string | null; thumbnail: string | null
  images?: { url: string }[]; metadata: Record<string, unknown> | null; variants: Variant[]; created_at?: string; updated_at?: string
  /** The PIM's code for the product. */
  external_id?: string | null; collection_id?: string | null; categories?: Category[]; options?: { id: string; title: string; values?: { value: string }[] }[]
}
export type Category = { id: string; name: string; handle: string; description?: string | null; parent_category_id?: string | null; rank?: number; metadata?: Record<string, unknown> | null }
export type Collection = { id: string; title: string; handle: string }
export type Address = { first_name: string; last_name: string; phone: string; address_1: string; address_2: string; city: string; province: string; postal_code: string; country_code: string }
export type Line = { id: string; variant_id: string; product_id: string; metadata?: Record<string, unknown> | null; product_title: string; variant_title: string; product_handle: string; thumbnail: string | null; quantity: number; unit_price: number; total: number; created_at?: string; /** Only in Medusa's answer about a basket. */ tax_lines?: { code: string | null }[]; /** Before any discount. */ original_total?: number; /** On a placed order: how many are packed, sent, and handed over. */ detail?: { fulfilled_quantity?: number; shipped_quantity?: number; delivered_quantity?: number } | null }
/** Which size or kind a line is. A product sold in one kind only often gives it the product's own name, and nobody needs that twice. */
export const kindOf = (i: Pick<Line, "product_title" | "variant_title">) => i.variant_title?.trim().toLowerCase() === i.product_title.trim().toLowerCase() ? "" : i.variant_title
export type Cart = {
  id: string; email: string | null; currency_code: string; region_id: string; total: number; item_total: number; shipping_total: number; tax_total: number
  original_shipping_total?: number; discount_total?: number; promotions?: Promotion[]
  items: Line[]; shipping_address: Partial<Address> | null; shipping_methods: { shipping_option_id: string; name: string; amount: number }[]
  metadata?: Record<string, unknown> | null; completed_at?: string | null; payment_collection?: { payment_sessions?: PaymentSession[] } | null
}
export type Promotion = { code: string; is_automatic?: boolean }
export type PaymentSession = { provider_id: string; status?: string; data: Record<string, unknown> }
export type Delivery = { id: string; name: string; amount?: number; calculated_price?: { calculated_amount: number }; type?: { code: string; description: string }; metadata?: Record<string, unknown> | null }
export type Order = { id: string; display_id: number; created_at?: string; email: string; currency_code: string; total: number; shipping_total: number; items: Line[]; payment_status?: string; /** What was paid back of it, while the order stands. */ refunded?: number; original_shipping_total?: number; discount_total?: number; promotions?: Promotion[]; shipping_methods?: Cart["shipping_methods"] }
export type Tax = { code: string; name: string; rate: number; amount: number }

/** Whether a variant can be bought now, by what Medusa says. */
export const isAvailable = (v: Variant) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0

/** The longest a customer waits when Medusa asks for patience, in seconds. */
const PATIENCE = 4
/** Medusa's type for too many wrong tries at an order's phone number. Waiting a few seconds changes nothing there. */
const TOO_MANY = '"too_many_tries"'
/** How long Medusa asks us to wait (its 429 with Retry-After), in seconds. A date is allowed there too. */
function waitFor(answer: Response) {
  const said = answer.headers.get("retry-after") ?? "", seconds = /^\d+$/.test(said) ? Number(said) : (Date.parse(said) - Date.now()) / 1000
  return Number.isFinite(seconds) ? Math.max(seconds, 1) : 1
}
/** The only way out to Medusa. Used by the files in src/lib. */
export async function call<T>(s: Storefront, path: string, init: { method?: string; body?: unknown; customer?: string } = {}): Promise<T> {
  let answer: Response
  let text: string
  for (let waited = 0; ; ) {
    try {
      answer = await fetch(secret(s.medusa.urlEnv) + path, {
        method: init.method ?? "GET", cache: "no-store", signal: AbortSignal.timeout(15_000),
        headers: { "x-publishable-api-key": secret(s.medusa.publishableKeyEnv, s), ...(init.body ? { "content-type": "application/json" } : {}), ...(init.customer ? { authorization: `Bearer ${init.customer}` } : {}) },
        body: init.body ? JSON.stringify(init.body) : undefined,
      })
      text = await answer.text()
    } catch (error) {
      throw new NoAnswer(`Medusa did not answer ${path.split("?")[0]}`, { cause: error })
    }
    // Too many questions at once: nothing was done, so the same one may be asked again. Never a refusal, which would read as "sold out" or "not found".
    // Its count of wrong tries is another thing: that one is an answer.
    if (answer.status !== 429 || text.includes(TOO_MANY)) break
    const wait = waitFor(answer)
    if ((waited += wait) > PATIENCE) throw new NoAnswer(`Medusa is too busy for ${path.split("?")[0]}`)
    await new Promise((go) => setTimeout(go, wait * 1000))
  }
  // 429 is "not now", never "sold out" or "not found".
  if (answer.status >= 500 || (answer.status === 429 && !text.includes(TOO_MANY))) throw new NoAnswer(`Medusa answered ${answer.status} to ${path.split("?")[0]}`)
  const body = text ? readAnswer(text) : {}
  if (!answer.ok) throw new Refused(answer.status, body.type ?? "", body.message ?? "", body.code ?? "")
  // For /healthz/shops: a shop whose Medusa stopped answering shows there.
  ;(live.medusaOk ??= new Map()).set(s.id, Date.now())
  return body as T
}
const post = <T,>(s: Storefront, path: string, body: unknown = {}) => call<T>(s, path, { method: "POST", body })
const orNull = async <T,>(work: Promise<T>): Promise<T | null> => {
  try { return await work } catch (e) { if (e instanceof Refused && e.status === 404) return null; throw e }
}

export const regions = (s: Storefront) => remember(`regions|${s.id}`, PRICES, async () =>
  (await call<{ regions: Region[] }>(s, "/store/regions?limit=100&fields=id,currency_code,metadata,*countries")).regions)

/** The region that prices a country, and whether people there can go through the checkout: `canPay` is also true in a test shop that only shows it. */
export async function market(s: Storefront, country: string) {
  const list = await regions(s)
  const of = (c?: string) => list.find((r) => r.countries.some((x) => x.iso_2 === c))
  const own = of(country)
  const region = own ?? of(s.priceCountry)
  return region ? { region, canPay: Boolean(own) && s.checkoutCountries.includes(country) && decidedFor(s, country) && (waysToPay(s, region.currency_code, country).length > 0 || s.tryCheckout) } : null
}

/** The countries where people can buy here: those of the checkout that have prices of their own. */
export async function sellsIn(s: Storefront) {
  const list = await regions(s)
  return s.checkoutCountries.filter((c) => {
    const own = list.find((r) => r.countries.some((x) => x.iso_2 === c))
    return own && decidedFor(s, c) && (!s.payments.length || waysToPay(s, own.currency_code, c).length > 0)
  })
}

/** The price before a sale, and how much is off. Only a price list Medusa calls a sale counts: a price agreed with one business isn't one. */
export function sale(v: Variant | undefined): { was: number; off: number } | null {
  const now = v?.calculated_price?.calculated_amount, was = v?.calculated_price?.original_amount
  if (v?.public_amount !== undefined || v?.calculated_price?.calculated_price?.price_list_type !== "sale" || now === undefined || !was || was <= now) return null
  return { was, off: Math.floor(((was - now) * 100) / was + 1e-9) }
}
/** Medusa gives sizes in no fixed order. The order set in Medusa comes first, then the lowest price, then the name. */
/** A price of zero is a price nobody has filled in, never a gift. */
export const realPrice = <P extends { calculated_amount: number }>(p: P | null | undefined) => (p && p.calculated_amount > 0 ? p : undefined)
const withPrices = (v: Variant): Variant => ({ ...v, calculated_price: realPrice(v.calculated_price), ...(v.prices ? { prices: v.prices.filter((x) => x.amount > 0) } : {}) })
export function inOrder(p: Product): Product {
  const price = (v: Variant) => v.calculated_price?.calculated_amount ?? Number.MAX_VALUE
  return { ...p, variants: p.variants.map(withPrices).sort((a, b) => (a.variant_rank ?? 0) - (b.variant_rank ?? 0) || price(a) - price(b) || a.title.localeCompare(b.title, "en", { numeric: true })) }
}

/**
 * A product stands in several shops, and ERPNext can send words meant for one of them alone, with the
 * sales channels they are for (`channels` on a row of `cetech_local_texts`). Another shop's are taken out here,
 * once, so that no page, search or sitemap shows them. A row that names no channels is left as it is.
 */
export const ownWords = (s: Storefront) => <P extends Pick<Product, "metadata">>(p: P): P => {
  const rows = p.metadata?.cetech_local_texts, here = s.medusa.salesChannelId
  if (!Array.isArray(rows)) return p
  const kept = rows.filter((r: { channels?: unknown } | null) => !Array.isArray(r?.channels) || (here !== undefined && r.channels.includes(here)))
  return kept.length === rows.length ? p : { ...p, metadata: { ...p.metadata, cetech_local_texts: kept } }
}
export const productFields = "id,title,subtitle,handle,description,thumbnail,external_id,collection_id,created_at,updated_at,*images,+metadata,*options,*options.values,*categories,*variants,*variants.options,*variants.calculated_price,*variants.prices,+variants.inventory_quantity"
export async function products(s: Storefront, region: Region, o: { q?: string; limit: number; offset: number }) {
  const query = new URLSearchParams({ region_id: region.id, limit: String(o.limit), offset: String(o.offset), order: "title", fields: productFields, ...(o.q ? { q: o.q } : {}) })
  const got = await call<{ products: Product[]; count: number }>(s, `/store/products?${query}`)
  return { ...got, products: got.products.map(inOrder).map(ownWords(s)) }
}
export const product = cache(async (s: Storefront, regionId: string, handle: string) => {
  return remember(`handle|${s.id}|${regionId}|${handle}`, PRICES, async () => {
    const query = new URLSearchParams({ region_id: regionId, handle, limit: "1", fields: productFields })
    const found = (await call<{ products: Product[] }>(s, `/store/products?${query}`)).products[0]
    return found ? ownWords(s)(inOrder(found)) : null
  })
})
/** What decides whether the products of a basket may be sold: their own facts, and their variants'. */
export async function productFacts(s: Storefront, ids: string[]) {
  const query = new URLSearchParams({ limit: String(ids.length), fields: "id,+metadata,*variants,+variants.metadata" })
  ids.forEach((id) => query.append("id[]", id))
  return ids.length ? (await call<{ products: Product[] }>(s, `/store/products?${query}`)).products : []
}
export async function handles(s: Storefront, limit: number, offset: number) {
  const got = await call<{ products: Pick<Product, "handle" | "updated_at" | "thumbnail" | "metadata">[]; count: number }>(s, `/store/products?limit=${limit}&offset=${offset}&order=id&fields=handle,updated_at,thumbnail,%2Bmetadata`)
  return { ...got, products: got.products.map(ownWords(s)) }
}

const CART = "+items.total,+items.original_total,+items.variant_id,*shipping_methods,+completed_at"
/** Medusa sends the lines in another order each time it is asked. Here they stand as they were added; those added at once always the same way. */
export const asAdded = <C extends Pick<Cart, "items">>(c: C): C => ({ ...c, items: c.items.toSorted((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id)) })
export const cart = async (s: Storefront, id: string) => { const c = (await orNull(call<{ cart: Cart }>(s, `/store/carts/${encodeURIComponent(id)}?fields=${CART}`)))?.cart; return c ? asAdded(c) : null }
/** With `items`, Medusa makes the basket and fills it in one step, which costs it about half of two. It then takes all of them or none. */
export const makeCart = async (s: Storefront, regionId: string, country: string, { customer, province, items }: { customer?: string; province?: string; items?: Piece[] } = {}) =>
  asAdded((await call<{ cart: Cart }>(s, `/store/carts?fields=${CART}`, { method: "POST", customer, body: { region_id: regionId, shipping_address: { country_code: country, province }, ...(items ? { items } : {}), metadata: { storefront: s.id } } })).cart)
/** Medusa keeps the price a line was added at. Naming the region again makes it look up today's, for the customer as they are now. */
export const reprice = async (s: Storefront, c: Pick<Cart, "id" | "region_id">) => asAdded((await post<{ cart: Cart }>(s, `/store/carts/${encodeURIComponent(c.id)}?fields=${CART}`, { region_id: c.region_id })).cart)
const addressOf = (c: Cart, country: string) => {
  const a = c.shipping_address ?? {}
  return { country_code: country, ...Object.fromEntries((["first_name", "last_name", "phone", "address_1", "address_2", "city", "province", "postal_code"] as const).flatMap((k) => (a[k] ? [[k, a[k]]] : []))) }
}
export type Piece = { variant_id: string; quantity: number }
/** One line for each variant. Medusa checks the stock line by line, so two lines of one variant could sell more than there is. */
export const joined = (items: { variant_id: string; quantity: number }[]) =>
  [...items.reduce((all, i) => all.set(i.variant_id, (all.get(i.variant_id) ?? 0) + i.quantity), new Map<string, number>())].map(([variant_id, quantity]) => ({ variant_id, quantity }))
export const doubled = (c: Pick<Cart, "items">) => joined(c.items).length < c.items.length
/** The same basket again, with these pieces in it: country, address, email and delivery come along. */
export async function copyCart(s: Storefront, c: Cart, { country, lang }: { country: string; lang: string }, pieces: { variant_id: string; quantity: number }[], marks: Record<string, string> = {}) {
  const items = joined(pieces)
  const address = addressOf(c, country)
  const make = async (all: typeof items) => (await post<{ cart: Cart }>(s, "/store/carts", { region_id: c.region_id, ...(c.email ? { email: c.email } : {}), shipping_address: address, billing_address: address, items: all, metadata: { ...marks, storefront: s.id, locale: lang, ...(buyerOf(c) ? buyerNote(s, buyerOf(c)) : {}) } })).cart
  let leftOut = false
  const made = await make(items).catch(async (error) => {
    // One product that left the shop or sold out makes Medusa refuse them all. The others still come along.
    if (!(error instanceof Refused) || !items.length) throw error
    const cart = await make([])
    for (const i of items) await addLine(s, cart.id, i.variant_id, i.quantity).catch((e) => { if (!(e instanceof Refused)) throw e; leftOut = true })
    return cart
  })
  if (items.length) for (const m of waysOn(s, c)) await setDelivery(s, made.id, m.shipping_option_id).catch((e) => { if (!(e instanceof Refused)) throw e })
  return { id: made.id, leftOut }
}
/** How many of each of these can be had now, in one question. A variant this shop does not sell is not in the answer. */
export async function stockOf(s: Storefront, ids: string[]): Promise<Map<string, number>> {
  const query = new URLSearchParams({ limit: String(ids.length), fields: "id,manage_inventory,allow_backorder,+inventory_quantity" })
  ids.forEach((id) => query.append("id[]", id))
  const { variants } = await call<{ variants: Pick<Variant, "id" | "manage_inventory" | "allow_backorder" | "inventory_quantity">[] }>(s, `/store/product-variants?${query}`)
  return new Map(variants.map((v) => [v.id, !v.manage_inventory || v.allow_backorder ? Infinity : (v.inventory_quantity ?? 0)]))
}
/** Which product each of these variants belongs to. One that this shop does not sell is not in the answer. */
export async function productsOf(s: Storefront, ids: string[]): Promise<Map<string, string>> {
  const query = new URLSearchParams({ limit: String(ids.length), fields: "id,product_id" })
  ids.forEach((id) => query.append("id[]", id))
  const { variants } = await call<{ variants: { id: string; product_id: string }[] }>(s, `/store/product-variants?${query}`)
  return new Map(variants.map((v) => [v.id, v.product_id]))
}
/** Gives back the basket as it is now, so nobody has to ask for it again. Never with `metadata` on the line: Medusa would then keep it apart from another line of the same variant. */
export async function addLine(s: Storefront, id: string, variant_id: string, quantity: number) {
  const c = asAdded((await post<{ cart: Cart }>(s, `/store/carts/${id}/line-items?fields=${CART}`, { variant_id, quantity })).cart)
  // The goods are in. If this gets no answer, the payment's own `reprice` still comes before any order.
  return taxesMixed(c) ? reprice(s, c).catch(() => c) : c
}
/**
 * Medusa (2.24.3 to 2.25.6) writes the taxes of a line over one another when more of it is added: VAT gone, say, and
 * GETFund there twice, so the tax shown is wrong while the total is right. Looking the basket up again writes them anew.
 * Their own repair is on its way (CETECH_Medusa issue 95). Once production runs it, this can go.
 */
const taxesMixed = (c: Pick<Cart, "items">) =>
  c.items.some(({ tax_lines = [] }) => new Set(tax_lines.map((t) => t.code)).size < tax_lines.length)
export const setLine = (s: Storefront, id: string, line: string, quantity: number) =>
  quantity > 0 ? post(s, `/store/carts/${id}/line-items/${encodeURIComponent(line)}`, { quantity }) : call(s, `/store/carts/${id}/line-items/${encodeURIComponent(line)}`, { method: "DELETE" })
/** The language comes along, for the messages about the order (`metadata.locale`), and so does who sent the customer (`marks`, src/lib/campaign.ts). */
export const setAddress = async (s: Storefront, id: string, email: string, a: Address, lang: string, buyer?: Buyer, marks: Record<string, string> = {}) =>
  asAdded((await post<{ cart: Cart }>(s, `/store/carts/${id}?fields=${CART}`, { email, shipping_address: a, billing_address: a, metadata: { ...marks, storefront: s.id, locale: lang, ...buyerNote(s, buyer) } })).cart)
/** The basket as it is with this code. Medusa counts the whole basket again. */
export const useCode = async (s: Storefront, id: string, code: string) => asAdded((await post<{ cart: Cart }>(s, `/store/carts/${encodeURIComponent(id)}/promotions?fields=${CART}`, { promo_codes: [code] })).cart)
export const dropCodes = (s: Storefront, id: string, codes: string[]) => call(s, `/store/carts/${encodeURIComponent(id)}/promotions`, { method: "DELETE", body: { promo_codes: codes } })
/** Only the second address line changes. The email stays as it is. */
export const setSecondLine = (s: Storefront, c: Cart, id: string, country: string, address_2: string) => {
  const a = { ...addressOf(c, country), address_2 }
  return post(s, `/store/carts/${id}`, { shipping_address: a, billing_address: a })
}
export const setEmail = (s: Storefront, id: string, email: string) => post(s, `/store/carts/${id}`, { email })
export const deliveries = async (s: Storefront, id: string) =>
  (await call<{ shipping_options: Delivery[] }>(s, `/store/shipping-options?cart_id=${encodeURIComponent(id)}&fields=%2Bmetadata`)).shipping_options.map((o) => factsFor(s, o))
/** What was chosen: one delivery, or one for each seller where several sell. */
export const waysOn = (s: Partial<Pick<Storefront, "marketplace">>, c: Pick<Cart, "shipping_methods">) => (s.marketplace ? c.shipping_methods : c.shipping_methods.slice(0, 1))
/** Takes the place of what was chosen for the same seller only. */
export const setDelivery = (s: Storefront, id: string, option_id: string) => post(s, `/store/carts/${id}/shipping-methods`, { option_id })
export const taxes = async (s: Storefront, id: string) =>
  (await orNull(call<{ tax_split: { taxes: Tax[] } }>(s, `/store/carts/${encodeURIComponent(id)}/tax-split`)))?.tax_split.taxes ?? []

export async function startPayment(s: Storefront, c: Cart, provider_id: string) {
  const { payment_collection } = await post<{ payment_collection: { id: string } }>(s, "/store/payment-collections", { cart_id: c.id })
  const made = await post<{ payment_collection: { amount?: number; payment_sessions: PaymentSession[] } }>(
    s, `/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id, data: { email: c.email } })
  // Medusa says "total_changed" once. After a double press or a lost answer another request may have heard it,
  // and this payment is for a total the customer has not seen. They see it first; the payment then goes on as it is.
  const { amount } = made.payment_collection
  if (amount !== undefined && Math.round(amount * 100) !== Math.round(c.total * 100)) throw new Refused(400, "not_allowed", `The payment is for ${amount}, the page showed ${c.total}`, "total_changed")
  return paymentPage(made.payment_collection.payment_sessions.find((p) => p.provider_id === provider_id))
}
/** Where a payment is made, when that is a page of the payment company. */
export function paymentPage(p: PaymentSession | undefined) {
  const url = p?.data.paystackTxAuthorizationUrl
  return typeof url === "string" ? url : null
}
/** What Paystack calls this payment, on the customer's receipt and for staff who look for it there. */
export const paymentReference = (p: PaymentSession | undefined) => (typeof p?.data.paystackTxRef === "string" ? p.data.paystackTxRef : null)
/** The payment page this basket was already sent to, if any. */
export const openPayment = (c: Cart) => c.payment_collection?.payment_sessions?.find((p) => paymentPage(p))
/** Medusa names an order's codes, and says whether it is paid, only when asked. */
const CODES = "%2Bpromotions.code,%2Bpromotions.is_automatic,%2Bpayment_status,%2Bstatus,%2Bcredit_line_total"
export const complete = (s: Storefront, id: string) =>
  post<{ type: "order"; order: Order } | { type: "cart"; error?: { message: string } }>(s, `/store/carts/${id}/complete`)
export const order = async (s: Storefront, id: string) => {
  const o = (await orNull(call<{ order: Order & Ended }>(s, `/store/orders/${encodeURIComponent(id)}?fields=${CODES}`)))?.order
  return o ? asPlaced(o) : null
}

/** Mobile Money that a customer sends by hand, for one order. Medusa gives it only with the order's email, which our server knows and no page shows. */
export type Momo = {
  status: "awaiting_payment" | "submitted" | "confirmed" | "rejected" | "expired"; amount: number; currency_code: string; expires_at: string; seconds_left: number
  can_extend: boolean; extended: boolean; transaction_id: string | null; /** Written by staff, for the customer. */ reason: string | null
  account: { name: string; number: string; network: string } | null; /** English only. */ message: string
}
const momoAt = (id: string) => `/store/momo/${encodeURIComponent(id)}`
export const momo = async (s: Storefront, id: string, email: string) => (await orNull(call<{ momo: Momo }>(s, `${momoAt(id)}?email=${encodeURIComponent(email)}`)))?.momo ?? null
export const extendMomo = (s: Storefront, id: string, email: string) => post(s, `${momoAt(id)}/extend`, { email })
/** `screenshot` in base64. */
export const proveMomo = (s: Storefront, id: string, proof: { email: string; transaction_id: string; screenshot: string }) => post(s, `${momoAt(id)}/proof`, proof)

/** What these products cost this one customer. Never kept, because it is theirs alone. */
export async function pricesFor(s: Storefront, customer: string, regionId: string, ids: string[]) {
  const query = new URLSearchParams({ region_id: regionId, limit: String(ids.length), fields: "id,*variants,*variants.calculated_price" })
  ids.forEach((id) => query.append("id[]", id))
  const { products } = await call<{ products: Pick<Product, "id" | "variants">[] }>(s, `/store/products?${query}`, { customer })
  return new Map(products.flatMap((p) => p.variants.flatMap((v) => (realPrice(v.calculated_price) ? [[v.id, v.calculated_price!] as const] : []))))
}

const STEPS_AT_ONCE = 20
/** Whether this customer is in a customer group, and their own price for each quantity, sales included, by variant. Null without a group, and from a Medusa that can't say. */
export async function stepsFor(s: Storefront, customer: string, regionId: string, ids: string[]): Promise<Map<string, { min_quantity: number; max_quantity: number | null; amount: number }[]> | null> {
  const mine = await orNull(call<{ groups: unknown[] }>(s, "/store/customers/me/groups", { customer }))
  // Without a group the prices are everybody's, and those are here already.
  if (!mine?.groups.length) return null
  const parts = Array.from({ length: Math.ceil(ids.length / STEPS_AT_ONCE) }, (_, i) => ids.slice(i * STEPS_AT_ONCE, (i + 1) * STEPS_AT_ONCE))
  const got = await Promise.all(parts.map((some) => call<{ products: { variants: { id: string; prices: { min_quantity: number; max_quantity: number | null; amount: number }[] }[] }[] }>(s, `/store/quantity-prices?${new URLSearchParams({ region_id: regionId, ids: some.join(",") })}`, { customer })))
  return new Map(got.flatMap((g) => g.products.flatMap((p) => p.variants.map((v) => [v.id, v.prices] as const))))
}

/**
 * What a cancelled order says, and one that was partly paid back. Medusa keeps the cancelling in `status` alone, and takes the whole amount off its
 * total: the page would say only "refunded", and a total of nothing under goods with a price. So its state is
 * "cancelled", and its total is what was ordered.
 * The other way round, Medusa calls the delivery cancelled when staff undo a packing to pack again, while the order
 * stands and is paid. Then nothing is packed yet, and that is all it says.
 * Money that is paid back comes off Medusa's total too, as a credit. The goods above it keep their prices, so the
 * total stays what was ordered here, and what was paid back is said apart.
 */
type Ended = { status?: string; credit_line_total?: number }
const ENDED = "status,credit_line_total"
/** The parcels of an order, for the last day to collect it. Only the star brings their metadata: Medusa drops it from single fields asked for beside `fulfillment_status`. Of the address it sends the number alone. */
const PARCELS = "*fulfillments"
export function asPlaced<T extends { total: number; fulfillment_status?: string; payment_status?: string; refunded?: number }>(o: T & Ended): T {
  const back = o.credit_line_total ?? 0, total = Math.round((o.total + back) * 100) / 100
  if (o.status === "canceled") return { ...o, fulfillment_status: "canceled", total }
  const now = o.status && o.fulfillment_status === "canceled" ? { ...o, fulfillment_status: "not_fulfilled" } : o
  return back > 0 && /refunded$/.test(o.payment_status ?? "") ? { ...now, total, refunded: back } : now
}

/** One order without anything about the person: Medusa is not even asked for the email, address or phone number, nor for a discount code, which may be meant for one person. */
export const followedOrder = async (s: Storefront, id: string) => {
  const o = (await orNull(call<{ order: Followed & Ended }>(s, `/store/orders/${encodeURIComponent(id)}?fields=id,display_id,created_at,currency_code,total,shipping_total,original_shipping_total,discount_total,payment_status,fulfillment_status,${ENDED},${PARCELS},*items,*shipping_methods`)))?.order
  return o ? asPlaced(o) : null
}
export type Followed = Omit<PastOrder, "email" | "metadata" | "shipping_address" | "promotions">

// Signed-in customers. `customer` is Medusa's own token for one customer, made in src/auth. It never reaches a browser.
export type SavedAddress = Address & { id: string; metadata?: Record<string, unknown> | null }
/** Medusa doesn't tell a shop which goods are in it, not even when asked for `fulfillments.items`: each line of the order says how many of it are packed (`detail`). */
export type Parcel = { id?: string; canceled_at?: string | null; delivered_at?: string | null; metadata?: Record<string, unknown> | null }
export type PastOrder = Order & { created_at: string; fulfillment_status?: string; fulfillments?: Parcel[] | null; metadata: Record<string, unknown> | null; shipping_address: Partial<Address> | null }
/** Of the money of an order. With a plus sign Medusa adds each to its usual answer. */
const MONEY = "%2Bstatus,%2Bpayment_collections.captured_amount,%2Bpayment_collections.refunded_amount"
/** `whole` adds its parcels, whether it is cancelled, and what was paid and paid back. */
type Whole = { fulfillments?: Parcel[] | null; status?: string; payment_collections?: { captured_amount?: number; refunded_amount?: number }[] | null }
/** One order, with the shop and language it was made in. Medusa keeps an order's own tags to itself here, so they come from its basket. */
export async function placedOrder(s: Storefront, id: string, { whole = false } = {}): Promise<(Order & Whole & { created_at?: string; shipping_address?: Partial<Address> | null; metadata: PastOrder["metadata"] }) | null> {
  const o = (await orNull(call<{ order: Order & Ended & Whole & { created_at?: string; shipping_address?: Partial<Address> | null; cart?: { id: string } | null } }>(s, `/store/orders/${encodeURIComponent(id)}?fields=%2Bcart.id,${CODES}${whole ? `,${PARCELS},${MONEY}` : ""}`)))?.order
  const basket = o?.cart && (await orNull(call<{ cart: Pick<PastOrder, "metadata"> }>(s, `/store/carts/${encodeURIComponent(o.cart.id)}?fields=id,metadata`)))
  return o ? { ...asPlaced(o), metadata: basket ? basket.cart.metadata : null } : null
}
export const customerSignIn = async (s: Storefront, note: string) => (await post<{ token: string }>(s, "/auth/customer/shop", { note })).token
/** Puts one guest order on the customer whom the shop's signed note names (CETECH_Medusa issue 89). 404 for every order it doesn't give. */
export const claimOrder = (s: Storefront, note: string) => post<{ order_id: string }>(s, "/store/order-claims", { note })
/** A guest's order by its number and phone, for a signed note of the shop's server (CETECH_Medusa issue 76). 404 for every pair that doesn't fit, 429 after too many. */
export const findOrder = (s: Storefront, note: string, display_id: number, phone: string) => post<{ order_id: string }>(s, "/store/orders/lookup", { note, display_id, phone })
export const makeCustomer = (s: Storefront, customer: string, body: { email: string; first_name?: string; last_name?: string }) => call(s, "/store/customers", { method: "POST", body, customer })
/**
 * What each shop noted about this customer. The browser never gets the customer's token, so only
 * our servers can write it. Medusa changes the named entry alone.
 */
const placeKey = (s: Storefront) => `shop_${s.id}`
export type CustomerPlace = { how: "direct" | "shared"; joined: string; left?: string }
export async function customerPlace(s: Storefront, customer: string): Promise<CustomerPlace | null> {
  const noted = (await call<{ customer: { metadata?: Record<string, unknown> | null } }>(s, "/store/customers/me?fields=id,metadata", { customer })).customer.metadata?.[placeKey(s)] as Partial<CustomerPlace> | null | undefined
  return noted?.how === "direct" || noted?.how === "shared" ? { how: noted.how, joined: String(noted.joined), ...(noted.left ? { left: String(noted.left) } : {}) } : null
}
export const noteCustomerPlace = (s: Storefront, customer: string, place: CustomerPlace) => call(s, "/store/customers/me", { method: "POST", body: { metadata: { [placeKey(s)]: place } }, customer })
export const cartToCustomer = (s: Storefront, customer: string, id: string) => call(s, `/store/carts/${encodeURIComponent(id)}/customer`, { method: "POST", body: {}, customer })
export const customerOrders = async (s: Storefront, customer: string, o: { id?: string; limit: number; offset: number }) => {
  const got = await call<{ orders: (PastOrder & Ended)[]; count: number }>(s, `/store/orders?${new URLSearchParams({ limit: String(o.limit), offset: String(o.offset), order: "-created_at", fields: `id,display_id,email,created_at,total,shipping_total,original_shipping_total,discount_total,currency_code,metadata,payment_status,fulfillment_status,promotions.code,promotions.is_automatic,*items,*shipping_address,*shipping_methods,${ENDED},${PARCELS}`, ...(o.id ? { id: o.id } : {}) })}`, { customer })
  return { ...got, orders: got.orders.map(asPlaced) }
}
/** One order with what a review needs to know: what was bought, when, and whether it was paid and delivered. */
export const boughtIn = async (s: Storefront, id: string) => {
  const o = (await orNull(call<{ order: Bought & Ended & { total: number } }>(s, `/store/orders/${encodeURIComponent(id)}?fields=id,created_at,total,payment_status,fulfillment_status,${ENDED},*items`)))?.order
  return o ? asPlaced(o) : null
}
export type Bought = Pick<PastOrder, "id" | "created_at" | "payment_status" | "fulfillment_status" | "items">
const ADDRESSES = 100
/**
 * One customer can have addresses in several shops of the platform, and each shop shows its own only.
 * Those from before the shops marked them have no shop. They show in the shops of the server's own
 * file, where they were saved, and never in a brand that only the dashboard has.
 */
export async function savedAddresses(s: Storefront, customer: string) {
  const all: SavedAddress[] = [], unmarked = inFile(s.id)
  for (let offset = 0; ; offset += ADDRESSES) {
    const { addresses, count } = await call<{ addresses: SavedAddress[]; count?: number }>(s, `/store/customers/me/addresses?limit=${ADDRESSES}&offset=${offset}&order=id&fields=%2Bmetadata`, { customer })
    all.push(...addresses)
    if (addresses.length < ADDRESSES || offset + addresses.length >= (count ?? Infinity)) break
  }
  return all.filter((a) => (a.metadata?.storefront ? a.metadata.storefront === s.id : unmarked))
}
/** What Medusa calls this customer. AccessLobby holds the true name, so a change there is written here. */
export const customerName = async (s: Storefront, customer: string) => {
  const { first_name, last_name } = (await call<{ customer: { first_name?: string | null; last_name?: string | null } }>(s, "/store/customers/me?fields=id,first_name,last_name", { customer })).customer
  return `${first_name ?? ""} ${last_name ?? ""}`.trim().replace(/\s+/g, " ")
}
export const renameCustomer = (s: Storefront, customer: string, body: { first_name: string; last_name: string }) => call(s, "/store/customers/me", { method: "POST", body, customer })
export const saveAddress = (s: Storefront, customer: string, body: Address) => call(s, "/store/customers/me/addresses", { method: "POST", body: { ...body, metadata: { storefront: s.id } }, customer })
export const changeAddress = (s: Storefront, customer: string, id: string, body: Address) => call(s, `/store/customers/me/addresses/${encodeURIComponent(id)}`, { method: "POST", body: { ...body, metadata: { storefront: s.id } }, customer })
export const dropAddress = (s: Storefront, customer: string, id: string) => call(s, `/store/customers/me/addresses/${encodeURIComponent(id)}`, { method: "DELETE", customer })

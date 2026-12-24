import { cache } from "react"
import { secret, type Storefront } from "./config"
import type { RawPrice } from "./money"

export class Refused extends Error {
  constructor(readonly status: number, readonly type: string, message: string) { super(message) }
}
/** Medusa did not answer. Not the same as a refusal: what we asked for may have happened. */
export class NoAnswer extends Error {}

export type Region = { id: string; currency_code: string; countries: { iso_2: string }[] }
export type Variant = {
  id: string; title: string; sku: string | null; thumbnail?: string | null; metadata?: Record<string, unknown> | null; inventory_quantity?: number
  options?: { value: string; option_id?: string }[]; manage_inventory: boolean; allow_backorder: boolean
  calculated_price?: { calculated_amount: number; currency_code: string }; prices?: RawPrice[]
}
export type Product = {
  id: string; title: string; handle: string; description: string | null; thumbnail: string | null
  images?: { url: string }[]; metadata: Record<string, unknown> | null; variants: Variant[]; created_at?: string; updated_at?: string
  /** The PIM's code for the product. */
  external_id?: string | null; collection_id?: string | null; categories?: Category[]; options?: { id: string; title: string; values?: { value: string }[] }[]
}
export type Category = { id: string; name: string; handle: string; description?: string | null; parent_category_id?: string | null; rank?: number; metadata?: Record<string, unknown> | null }
export type Collection = { id: string; title: string; handle: string }
export type Address = { first_name: string; last_name: string; phone: string; address_1: string; address_2: string; city: string; province: string; postal_code: string; country_code: string }
export type Line = { id: string; product_title: string; variant_title: string; product_handle: string; thumbnail: string | null; quantity: number; unit_price: number; total: number }
export type Cart = {
  id: string; email: string | null; currency_code: string; region_id: string; total: number; item_total: number; shipping_total: number; tax_total: number
  items: Line[]; shipping_address: Partial<Address> | null; shipping_methods: { shipping_option_id: string; name: string; amount: number }[]
  completed_at?: string | null
}
export type Delivery = { id: string; name: string; amount?: number; calculated_price?: { calculated_amount: number }; type?: { code: string; description: string } }
export type Order = { id: string; display_id: number; email: string; currency_code: string; total: number; shipping_total: number; items: Line[]; payment_status?: string }
export type Tax = { code: string; name: string; rate: number; amount: number }

/** Whether a variant can be bought now, by what Medusa says. */
export const isAvailable = (v: Variant) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0

/** The only way out to Medusa. Used by the files in src/lib. */
export async function call<T>(s: Storefront, path: string, init: { method?: string; body?: unknown; customer?: string } = {}): Promise<T> {
  let answer: Response
  let text: string
  try {
    answer = await fetch(secret(s.medusa.urlEnv) + path, {
      method: init.method ?? "GET", cache: "no-store", signal: AbortSignal.timeout(15_000),
      headers: { "x-publishable-api-key": secret(s.medusa.publishableKeyEnv), ...(init.body ? { "content-type": "application/json" } : {}), ...(init.customer ? { authorization: `Bearer ${init.customer}` } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
    })
    text = await answer.text()
  } catch (error) {
    throw new NoAnswer(`Medusa did not answer ${path.split("?")[0]}`, { cause: error })
  }
  if (answer.status >= 500) throw new NoAnswer(`Medusa answered ${answer.status} to ${path.split("?")[0]}`)
  const body = text ? JSON.parse(text) : {}
  if (!answer.ok) throw new Refused(answer.status, body.type ?? "", body.message ?? "")
  return body as T
}
const post = <T,>(s: Storefront, path: string, body: unknown = {}) => call<T>(s, path, { method: "POST", body })
const orNull = async <T,>(work: Promise<T>): Promise<T | null> => {
  try { return await work } catch (e) { if (e instanceof Refused && e.status === 404) return null; throw e }
}

const regions = cache(async (s: Storefront) =>
  (await call<{ regions: Region[] }>(s, "/store/regions?limit=100&fields=id,currency_code,*countries")).regions)

/** The region that prices a country, and whether the country really belongs to it. */
export async function market(s: Storefront, country: string) {
  const list = await regions(s)
  const of = (c?: string) => list.find((r) => r.countries.some((x) => x.iso_2 === c))
  const own = of(country)
  const region = own ?? of(s.priceCountry)
  return region ? { region, canPay: Boolean(own) && s.checkoutCountries.includes(country) && s.payments.length > 0 } : null
}

export const productFields = "id,title,handle,description,thumbnail,external_id,collection_id,created_at,updated_at,*images,+metadata,*options,*options.values,*categories,*variants,*variants.options,*variants.calculated_price,*variants.prices,+variants.inventory_quantity"
export async function products(s: Storefront, region: Region, o: { q?: string; limit: number; offset: number }) {
  const query = new URLSearchParams({ region_id: region.id, limit: String(o.limit), offset: String(o.offset), order: "title", fields: productFields, ...(o.q ? { q: o.q } : {}) })
  return call<{ products: Product[]; count: number }>(s, `/store/products?${query}`)
}
export const product = cache(async (s: Storefront, regionId: string, handle: string) => {
  const query = new URLSearchParams({ region_id: regionId, handle, limit: "1", fields: productFields })
  return (await call<{ products: Product[] }>(s, `/store/products?${query}`)).products[0] ?? null
})
export async function handles(s: Storefront, limit: number, offset: number) {
  return call<{ products: Pick<Product, "handle" | "updated_at" | "thumbnail" | "metadata">[]; count: number }>(s, `/store/products?limit=${limit}&offset=${offset}&order=id&fields=handle,updated_at,thumbnail,%2Bmetadata`)
}

const CART = "+items.total,*shipping_methods,+completed_at"
export const cart = async (s: Storefront, id: string) => (await orNull(call<{ cart: Cart }>(s, `/store/carts/${encodeURIComponent(id)}?fields=${CART}`)))?.cart ?? null
export const makeCart = async (s: Storefront, regionId: string, country: string) =>
  (await post<{ cart: Cart }>(s, "/store/carts", { region_id: regionId, shipping_address: { country_code: country }, metadata: { storefront: s.id } })).cart
export const addLine = (s: Storefront, id: string, variant_id: string, quantity: number) => post(s, `/store/carts/${id}/line-items`, { variant_id, quantity })
export const setLine = (s: Storefront, id: string, line: string, quantity: number) =>
  quantity > 0 ? post(s, `/store/carts/${id}/line-items/${encodeURIComponent(line)}`, { quantity }) : call(s, `/store/carts/${id}/line-items/${encodeURIComponent(line)}`, { method: "DELETE" })
export const setAddress = (s: Storefront, id: string, email: string, a: Address) => post(s, `/store/carts/${id}`, { email, shipping_address: a, billing_address: a })
export const deliveries = async (s: Storefront, id: string) =>
  (await call<{ shipping_options: Delivery[] }>(s, `/store/shipping-options?cart_id=${encodeURIComponent(id)}`)).shipping_options
export const setDelivery = (s: Storefront, id: string, option_id: string) => post(s, `/store/carts/${id}/shipping-methods`, { option_id })
export const taxes = async (s: Storefront, id: string) =>
  (await orNull(call<{ tax_split: { taxes: Tax[] } }>(s, `/store/carts/${encodeURIComponent(id)}/tax-split`)))?.tax_split.taxes ?? []

export async function startPayment(s: Storefront, c: Cart, provider_id: string) {
  const { payment_collection } = await post<{ payment_collection: { id: string } }>(s, "/store/payment-collections", { cart_id: c.id })
  const made = await post<{ payment_collection: { payment_sessions: { provider_id: string; data: Record<string, unknown> }[] } }>(
    s, `/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id, data: { email: c.email } })
  const session = made.payment_collection.payment_sessions.find((p) => p.provider_id === provider_id)
  const url = session?.data.paystackTxAuthorizationUrl
  return typeof url === "string" ? url : null
}
export const complete = (s: Storefront, id: string) =>
  post<{ type: "order"; order: Order } | { type: "cart"; error?: { message: string } }>(s, `/store/carts/${id}/complete`)
export const order = async (s: Storefront, id: string) => (await orNull(call<{ order: Order }>(s, `/store/orders/${encodeURIComponent(id)}`)))?.order ?? null

// Signed-in customers. `customer` is Medusa's own token for one customer, made in src/auth. It never reaches a browser.
export type SavedAddress = Address & { id: string }
export type PastOrder = Order & { created_at: string; fulfillment_status?: string; metadata: Record<string, unknown> | null; shipping_address: Partial<Address> | null }
export const customerSignIn = async (s: Storefront, note: string) => (await post<{ token: string }>(s, "/auth/customer/shop", { note })).token
export const makeCustomer = (s: Storefront, customer: string, body: { email: string; first_name?: string; last_name?: string }) => call(s, "/store/customers", { method: "POST", body, customer })
export const cartToCustomer = (s: Storefront, customer: string, id: string) => call(s, `/store/carts/${encodeURIComponent(id)}/customer`, { method: "POST", body: {}, customer })
export const customerOrders = (s: Storefront, customer: string, o: { id?: string; limit: number; offset: number }) =>
  call<{ orders: PastOrder[]; count: number }>(s, `/store/orders?${new URLSearchParams({ limit: String(o.limit), offset: String(o.offset), order: "-created_at", fields: "id,display_id,email,created_at,total,shipping_total,currency_code,metadata,payment_status,fulfillment_status,*items,*shipping_address", ...(o.id ? { id: o.id } : {}) })}`, { customer })
export const savedAddresses = async (s: Storefront, customer: string) => (await call<{ addresses: SavedAddress[] }>(s, "/store/customers/me/addresses?limit=50", { customer })).addresses
export const saveAddress = (s: Storefront, customer: string, body: Address) => call(s, "/store/customers/me/addresses", { method: "POST", body, customer })
export const dropAddress = (s: Storefront, customer: string, id: string) => call(s, `/store/customers/me/addresses/${encodeURIComponent(id)}`, { method: "DELETE", customer })

import { forStaff } from "./called"
import { APIError, type Endpoint, type Payload, type PayloadRequest } from "payload"
import { idOf, isOwner, may, sees, shopsWith } from "./access"
import { note } from "./history"
import { codeOf, FACT_FIELDS, FACTS, factsOf } from "./page-facts"
import { pickedUp, type Todo, todoOf } from "./journeys"
import { partOf } from "./part"
import type { Permission } from "./permissions"

/**
 * A shop's own orders, customers and products, asked from Medusa each time and never kept here.
 * Medusa's admin has no roles: whoever comes in sees every brand. So this server asks with one key
 * and hands each person only what belongs to a shop where they may see orders. Medusa is asked for
 * one sales channel, and every order it sends is checked again here (`isMine`). Only reading.
 * With BACKEND_PARTS=orders the back end asks Medusa for the orders instead (docs/architecture/BRAND-ORDERS.md). Who may see
 * what is decided here either way. Products are still asked from here.
 */
type Doc = Record<string, any>
/** Said to the person as it stands. */
export class Say extends Error { constructor(readonly status: number, message: string) { super(message) } }
const DAY = 86_400_000, BATCH = 100
/** One question looks at this many orders and takes this long at most. Whoever reads more goes on from there. */
const MOST = 2000, LONGEST = 20_000
export const PERIODS = [7, 30, 90, 365]
export const STATES: Record<string, string> = { pending: "Open", completed: "Done", canceled: "Cancelled", requires_action: "Needs a look", archived: "Put away" }

/**
 * Called before somebody sees customers' personal details: who (req.user), which shop, and which
 * order, by the number people say. The brand's owner reads it in the shop's history. Give it no customer data.
 */
export async function noted(req: PayloadRequest, { shop, what, order }: { shop: number; what: "order" | "customers" | "download"; order?: string }) {
  await note(req, { shop, what: `saw ${what}`, words: { order: `Looked at order ${order}`, customers: "Looked at the list of customers", download: "Downloaded the orders" }[what] })
}

/** The number people say, and Medusa's own where there is none. */
export const orderName = (o: { id: string; number: number | null }) => (o.number === null ? o.id : `#${o.number}`)

// ---- Medusa ----
const { asked: elsewhere, ask: askSales } = partOf("orders", { own: [], away: "The orders can't be reached right now. Try again in a few minutes." })
/** For products it has to be this server itself. */
export const connected = (asked?: Permission | readonly Permission[]) => Boolean(process.env.MEDUSA_URL && process.env.MEDUSA_ADMIN_KEY) || ([asked].flat().some((x) => x !== "products.see") && elsewhere())
const FAILED = {
  unset: () => new Say(503, "Orders are not connected yet. The platform owner connects them on this dashboard's server."),
  refused: () => new Say(502, "Medusa refused this dashboard's key. Tell the platform owner."),
  away: () => new Say(503, AWAY),
}
const AWAY = "Medusa, which keeps the orders, doesn't answer now. Try again in a minute."
/** The only call from here to Medusa. It can only read. The key never leaves this function, and no answer or address is logged: both can hold a customer's data. */
async function ask(about: "orders" | "products" | "stock-locations", query: Record<string, string>, id?: string): Promise<Doc | null> {
  const { MEDUSA_URL: url, MEDUSA_ADMIN_KEY: key } = process.env
  if (!url || !key) throw FAILED.unset()
  let status = 0
  try {
    const answer = await fetch(`${url.replace(/\/+$/, "")}/admin/${about}${id ? `/${encodeURIComponent(id)}` : ""}?${new URLSearchParams(query)}`, { headers: { authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000) })
    status = answer.status
    if (id && status === 404) return null
    if (answer.ok) return (await answer.json()) as Doc
  } catch { /* said below */ }
  console.error(JSON.stringify({ event: "medusa_failed", about, status }))
  throw status === 401 || status === 403 ? FAILED.refused() : FAILED.away()
}
/** The same from the back end, which gets the shop's channel and mark, and lets no other shop's order out. */
async function fromSales<T extends object>(what: "list" | "one", shop: Shop, body: object, patience: number): Promise<T> {
  const answer = await askSales<T | { failed: keyof typeof FAILED }>(what, { channel: shop.channel, shop: shop.key, unmarked: shop.unmarked || !shop.shared, ...body }, patience)
    .catch((error: unknown) => { throw error instanceof APIError ? new Say(error.status, error.message) : error })
  if ("failed" in answer) throw FAILED[answer.failed]()
  return answer
}
const listOf = (answer: Doc | null, name: string): Doc[] => { const all = answer?.[name]; if (!Array.isArray(all)) throw new Say(503, AWAY); return all }

// ---- Which shop, and which orders are its own ----
export type Shop = { id: number; key: string; name: string; channel: string; /** Another shop has the same channel. */ shared: boolean; /** The platform owner also sees orders that say no shop. */ unmarked: boolean; /** Whether this person may see amounts. Without it none leaves this file. */ money: boolean; pays: Record<string, string> }
/** The shops where this person may see orders, or something else that comes from Medusa. Order staff can't read a shop's settings, so this asks for the names only. */
export async function shopsWithOrders(payload: Payload, user: unknown, asked: Permission | readonly Permission[] = "orders.see") {
  const ids = shopsWith(user, asked)
  if (!isOwner(user) && !ids.length) return []
  return forStaff((await payload.find({ collection: "shops", where: isOwner(user) ? {} : { id: { in: ids } }, draft: true, depth: 0, pagination: false, overrideAccess: true, select: { key: true, name: true, called: true } })).docs)
}
const channelOf = (s: { connection?: { salesChannelId?: string | null } | null }) => s.connection?.salesChannelId?.trim() || null
/** Throws unless this person may see this of the shop. The channel is the public one, which only the platform owner can set. */
export async function shopOf(payload: Payload, user: unknown, id: number, asked: Permission | readonly Permission[] = "orders.see"): Promise<Shop> {
  if (!user) throw new Say(401, "Sign in first.")
  // The same words for a shop that doesn't exist: nobody learns which numbers are taken.
  if (!sees(user, id, asked)) throw new Say(403, `You may not see the ${asked === "customers.see" ? "customers" : asked === "products.see" ? "products" : asked === "referrals.manage" || typeof asked !== "string" ? "referral partners" : asked === "reports.see" ? "numbers" : "orders"} of this shop.`)
  const all = { collection: "shops", depth: 0, pagination: false, overrideAccess: true } as const
  const open = (await payload.find({ ...all, draft: false })).docs, shop = open.find((s) => s.id === id)
  if (!shop) throw new Say(404, "There is no such shop.")
  if (shop._status !== "published") throw new Say(409, "This shop is not public, so it has no orders to show.")
  const channel = channelOf(shop)
  if (!channel) throw new Say(409, "This shop has no sales channel of its own in Medusa yet, so its orders can't be told apart from others. The platform owner sets it under Connections.")
  // A draft counts too: an order must not show to one brand because the other isn't public yet.
  const others = [...open, ...(await payload.find({ ...all, draft: true })).docs].filter((s) => s.id !== id)
  return { id, key: shop.key, name: shop.name, channel, shared: others.some((s) => channelOf(s) === channel), unmarked: isOwner(user), money: sees(user, id, "money.see"),
    pays: Object.fromEntries((shop.selling?.payments ?? []).flatMap((p) => (p.provider && p.label ? [[p.provider, p.label]] : []))) }
}
/** Whatever Medusa sends, only this shop's orders get past here. */
export function isMine(shop: Pick<Shop, "key" | "channel" | "shared" | "unmarked">, o: Doc) {
  if (!shop.channel || o.sales_channel_id !== shop.channel || o.is_draft_order === true) return false
  const mark = o.metadata?.storefront
  return mark === undefined || mark === null || mark === "" ? shop.unmarked || !shop.shared : mark === shop.key
}

// ---- Orders ----
const number = (x: unknown) => { const n = x === null || x === undefined || x === "" ? NaN : Number(x); return Number.isFinite(n) ? n : null }
const text = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null)
const nameOf = (a: Doc | null | undefined) => [a?.first_name, a?.last_name].map(text).filter(Boolean).join(" ") || null
const OWN = "id,sales_channel_id,metadata,created_at,status,is_draft_order"
const SHORT = `${OWN},display_id,email,currency_code,total,shipping_address.first_name,shipping_address.last_name`
const short = (shop: Pick<Shop, "money">) => (o: Doc) => ({ id: String(o.id), number: number(o.display_id), at: String(o.created_at), status: String(o.status), payment: String(o.payment_status), delivery: String(o.fulfillment_status), name: nameOf(o.shipping_address), email: text(o.email), currency: String(o.currency_code ?? ""), total: shop.money ? number(o.total) : null })
export type Short = ReturnType<ReturnType<typeof short>>

const ITEMS = "items.product_title,items.title,items.variant_title,items.variant_sku,items.quantity,items.unit_price,items.total,items.detail.fulfilled_quantity"
const AMOUNTS = "item_total,shipping_total,discount_total,tax_total"
/** What each list needs of an order. The back end has the same ones (backend/src/sales/staff-orders.ts): change both together. */
const LISTS = {
  short: SHORT, queues: `${SHORT},shipping_methods.name`, referred: `${SHORT},item_total,item_tax_total,payment_collections.refunded_amount`,
  sheet: `${SHORT},${AMOUNTS},${ITEMS},shipping_methods.name,shipping_address.phone,shipping_address.city,shipping_address.province,shipping_address.country_code`,
}
type Look = { list: keyof typeof LISTS; status?: string; number?: number; from?: string; before?: string; enough?: number }
/**
 * This shop's orders, newest first. `on` is where to go on: the time of the last order looked at.
 * Medusa knows no filter for a shop's mark or for exactly one order number, so both are done here.
 * What Medusa is asked for is checked again too.
 */
async function walk(shop: Shop, { list, status, number: wanted, from, before, enough = Infinity }: Look): Promise<{ orders: Doc[]; on?: string }> {
  if (elsewhere()) {
    // As long as the back end may take: its last question to Medusa can begin at the very end.
    const { orders, on } = await fromSales<{ orders: Doc[]; on?: string }>("list", shop, { list, status, number: wanted, from, before, ...(enough < Infinity ? { enough } : {}) }, LONGEST + 10_000)
    return { orders: orders.filter((o) => isMine(shop, o)), on }
  }
  const found = new Map<string, Doc>(), end = Date.now() + LONGEST
  let last: string | undefined
  for (let offset = 0; ; offset += BATCH) {
    if (offset >= MOST || Date.now() > end) return { orders: [...found.values()], on: last }
    const rows = listOf(await ask("orders", { "sales_channel_id[]": shop.channel, order: "-created_at", limit: String(BATCH), offset: String(offset), fields: LISTS[list],
      ...(status ? { status } : {}), ...(wanted ? { q: String(wanted) } : {}), ...(from ? { "created_at[$gte]": from } : {}), ...(before ? { "created_at[$lt]": before } : {}) }), "orders")
    for (const o of rows) {
      const at = String(o.created_at)
      // Orders of the same moment stay together, or the next page would miss one.
      if (found.size >= enough && at !== last) return { orders: [...found.values()], on: last }
      last = at
      if (!isMine(shop, o) || (status && o.status !== status) || (wanted && number(o.display_id) !== wanted) || (from && Date.parse(at) < Date.parse(from)) || (before && Date.parse(at) >= Date.parse(before))) continue
      found.set(String(o.id), o)
    }
    if (rows.length < BATCH) return { orders: [...found.values()], on: undefined }
  }
}
/** The start of the first of these days, today included. A day is UTC's, as in the totals. */
export const since = (days: number) => `${new Date(Date.now() - (days - 1) * DAY).toISOString().slice(0, 10)}T00:00:00.000Z`

export const PAGE = 25
export async function ordersOf(shop: Shop, o: { status?: string; number?: number; before?: string } = {}) {
  const { orders, on } = await walk(shop, { list: "short", ...o, enough: o.number ? 1 : PAGE })
  return { orders: orders.map(short(shop)), older: on && !(o.number && orders.length) ? on : null }
}

const FULL = `${SHORT},${AMOUNTS},credit_line_total,${ITEMS},items.variant.metadata,shipping_methods.name,shipping_methods.total,shipping_address.company,shipping_address.phone,shipping_address.address_1,shipping_address.address_2,shipping_address.city,shipping_address.province,shipping_address.postal_code,shipping_address.country_code,payment_collections.payments.provider_id,promotions.code,fulfillments.canceled_at,fulfillments.metadata`
/** Staff see Medusa's code of what was bought, and an outside business's own code in place of our id. */
const itemOf = (i: Doc) => ({ name: text(i.product_title) ?? text(i.title) ?? "Product", kind: text(i.variant_title), code: codeOf({ sku: i.variant_sku, metadata: { core: i.variant?.metadata?.core } }), quantity: number(i.quantity), each: number(i.unit_price), total: number(i.total), packed: number(i.detail?.fulfilled_quantity) })
/** Null when there is no such order, and just the same when it is another brand's. */
export async function orderOf(shop: Shop, id: string) {
  if (!/^\w[\w-]{0,99}$/.test(id)) return null
  // The back end asks Medusa twice for one order.
  const o = (elsewhere() ? await fromSales<{ order: Doc | null }>("one", shop, { id }, 18_000) : await ask("orders", { fields: FULL }, id))?.order as Doc | undefined
  if (!o || o.id !== id || !isMine(shop, o)) return null
  const a: Doc = o.shipping_address ?? {}, sums = (of: string) => (o.payment_collections ?? []).reduce((sum: number, c: Doc) => sum + (number(c[of]) ?? 0), 0) as number
  const providers = [...new Set((o.payment_collections ?? []).flatMap((c: Doc) => (c.payments ?? []).map((p: Doc) => String(p.provider_id))))] as string[]
  // Medusa takes off its total what was paid back. The page says that in a line of its own, so its total is what was ordered.
  const left = number(o.total), ordered = left === null ? null : Math.round((left + (number(o.credit_line_total) ?? 0)) * 1000) / 1000
  const choices = ((o.shipping_methods ?? []) as Doc[]).map((m) => ({ name: text(m.name) ?? "Delivery", amount: shop.money ? number(m.total) : null }))
  return { ...short(shop)(o), pickup: pickedUp(choices),
    /** Staff pressed "Ready to Collect" in ERPNext, as the shop reads it too (src/lib/delivery.ts). */
    ready: ((o.fulfillments ?? []) as Doc[]).some((f) => !f.canceled_at && Boolean(f.metadata?.cetech_ready_to_collect)), marked: Boolean(o.metadata?.storefront), items: ((o.items ?? []) as Doc[]).map(itemOf).map((i) => (shop.money ? i : { ...i, each: null, total: null })),
    amounts: !shop.money ? null : { items: number(o.item_total), delivery: number(o.shipping_total), discount: number(o.discount_total), tax: number(o.tax_total), total: ordered, paid: sums("captured_amount"), refunded: sums("refunded_amount") },
    choices, ways: providers.map((p) => shop.pays[p] ?? p), codes: !shop.money ? [] : ((o.promotions ?? []) as Doc[]).flatMap((p) => text(p.code) ?? []),
    phone: text(a.phone), address: [a.company, a.address_1, a.address_2, a.city, a.province, a.postal_code].flatMap((x) => text(x) ?? []), country: text(a.country_code)?.toLowerCase() ?? null }
}

/** People who ordered in this shop, from its orders alone. Medusa's own customer record isn't asked: it can hold what a person did with another brand. */
export async function customersOf(shop: Shop) {
  const { orders, on } = await walk(shop, { list: "short" }), people = new Map<string, { name: string | null; email: string; orders: number; last: string }>()
  for (const o of orders.map(short(shop))) {
    const email = o.email?.toLowerCase(), known = email && people.get(email)
    if (known) { known.orders++; known.name ??= o.name } else if (email) people.set(email, { name: o.name, email, orders: 1, last: o.at })
  }
  return { customers: [...people.values()], all: !on, orders: orders.length }
}

/** What became of an order that a code brought. Only a paid one can count for a reward. "look": partly paid back, or something a person must judge. */
export type Fate = "own" | "lost" | "look" | "paid" | "waiting"
type Partner = { code: string; email?: string | null; createdAt: string; until?: string | null }
/**
 * The orders of these days that came by a referral link, for each code. A code counts from the day it was made until its
 * last day, so that nobody inherits the orders of somebody who had the same code before. The shop writes any code that
 * looks like one, so whatever is on no partner's list is only counted (`unknown`). Goods: after discounts, without tax and delivery.
 */
export async function referredOf(shop: Shop, partners: Partner[], days: number) {
  const { orders, on } = await walk(shop, { list: "referred", from: since(days) }), known = new Map(partners.map((p) => [p.code, p]))
  let unknown = 0
  const found = orders.flatMap((o) => {
    const code = text(o.metadata?.referral_code), s = short(shop)(o)
    if (!code) return []
    const p = known.get(code), day = s.at.slice(0, 10)
    if (!p || Date.parse(s.at) < Date.parse(p.createdAt) || (p.until && day > p.until.slice(0, 10))) { unknown++; return [] }
    const back = (o.payment_collections ?? []).some((c: Doc) => (number(c.refunded_amount) ?? 0) > 0), all = number(o.item_total), tax = number(o.item_tax_total)
    const fate: Fate = p.email && s.email?.toLowerCase() === p.email.trim().toLowerCase() ? "own" : s.status === "canceled" || ["refunded", "canceled"].includes(s.payment) ? "lost"
      : back || s.status === "requires_action" || ["partially_refunded", "requires_action"].includes(s.payment) ? "look" : s.payment === "captured" ? "paid" : "waiting"
    // Without the tax nobody knows what the goods alone cost, and a guess here would end up in somebody's reward.
    return [{ id: s.id, number: s.number, at: s.at, code, status: s.status, payment: s.payment, fate, currency: s.currency, goods: shop.money && all !== null && tax !== null ? Math.round((all - tax) * 1000) / 1000 : null }]
  })
  return { orders: found, unknown, all: !on }
}

export type Referred = Awaited<ReturnType<typeof referredOf>>

/** What was ordered each day, in each currency. Cancelled orders are counted apart and bring no money. */
export async function countsOf(shop: Shop, days: number) {
  const { orders, on } = await walk(shop, { list: "short", from: since(days) }), rows = new Map<string, { day: string; currency: string; orders: number; amount: number | null; cancelled: number }>()
  for (const o of orders.map(short(shop))) {
    const day = o.at.slice(0, 10), key = `${day}|${o.currency}`, row = rows.get(key) ?? { day, currency: o.currency, orders: 0, amount: shop.money ? 0 : null, cancelled: 0 }
    if (o.status === "canceled") row.cancelled++
    else { row.orders++; row.amount = shop.money ? Math.round(((row.amount ?? 0) + (o.total ?? 0)) * 1000) / 1000 : null }
    rows.set(key, row)
  }
  return { days: [...rows.values()], all: !on }
}

/**
 * A program such as Excel runs a cell that begins like a formula, and customers type names and
 * addresses. A quote mark in front makes it words. In some languages a semicolon starts the next
 * cell, whatever stands around it, so none is left in.
 */
export const cell = (x: string | number | null) => {
  if (typeof x === "number") return String(x)
  const words = (x ?? "").replace(/[\s\0]+/g, " ").replaceAll(";", ",")
  return `"${/^ ?[=+\-@＝＋－＠]/.test(words) ? "'" : ""}${words.replaceAll('"', '""')}"`
}
const HEAD = ["Order", "Time (UTC)", "Status", "Payment", "Delivery", "Name", "Email", "Phone", "City", "Region", "Country", "Products", "Delivery choice", "Currency", "Products total", "Delivery fee", "Discount", "Total"]
export async function sheetOf(shop: Shop, days: number) {
  const { orders, on } = await walk(shop, { list: "sheet", from: since(days) })
  // Never half a list that looks whole: somebody may do the books with it.
  if (on) throw new Say(413, "There are too many orders in this time for one file. Choose fewer days.")
  const lines = orders.map((o) => {
    const s = short(shop)(o), a: Doc = o.shipping_address ?? {}
    return [s.number, s.at.slice(0, 16).replace("T", " "), STATES[s.status] ?? s.status, PAID[s.payment] ?? s.payment, SENT[s.delivery] ?? s.delivery, s.name, s.email, text(a.phone), text(a.city), text(a.province), text(a.country_code)?.toUpperCase() ?? null,
      ((o.items ?? []) as Doc[]).map(itemOf).map((i) => `${i.quantity} x ${i.name}${i.kind ? ` (${i.kind})` : ""}`).join(" | "), ((o.shipping_methods ?? []) as Doc[]).map((m) => m.name).join(" | "), s.currency.toUpperCase(), number(o.item_total), number(o.shipping_total), number(o.discount_total), s.total]
  })
  // The mark in front tells Excel that the letters are UTF-8.
  return `\uFEFF${[HEAD, ...lines].map((l) => l.map(cell).join(",")).join("\r\n")}\r\n`
}
export const PAID: Record<string, string> = { not_paid: "Not paid", awaiting: "Waiting for payment", authorized: "Money not confirmed yet", partially_authorized: "Partly agreed", captured: "Paid", partially_captured: "Partly paid", refunded: "Paid back", partially_refunded: "Partly paid back", canceled: "Payment cancelled", requires_action: "Payment needs a look" }
export const SENT: Record<string, string> = { not_fulfilled: "Not packed", partially_fulfilled: "Partly packed", fulfilled: "Packed", partially_shipped: "Partly sent", shipped: "Sent", partially_delivered: "Partly delivered", delivered: "Delivered", canceled: "Sending cancelled" }

// ---- Products ----
const PRODUCTS = 50
const GOODS = `id,title,handle,status,created_at,sales_channels.id,${FACT_FIELDS},variants.id,variants.manage_inventory,variants.prices.amount,variants.prices.currency_code,variants.prices.min_quantity,variants.prices.price_rules.attribute,variants.prices.price_rules.value,variants.inventory_items.required_quantity,variants.inventory_items.inventory.location_levels.location_id,variants.inventory_items.inventory.location_levels.stocked_quantity,variants.inventory_items.inventory.location_levels.reserved_quantity`
const inShop = (shop: Shop) => (x: Doc) => ((x.sales_channels ?? []) as Doc[]).some((c) => c.id === shop.channel)
/** The places this channel sells from. Another brand's store is not its business, so only these count as stock. Null: nobody knows. */
const placesOf = (shop: Shop) => ask("stock-locations", { "sales_channel_id[]": shop.channel, limit: "100", fields: "id,sales_channels.id" }).then((a) => new Set<string>(listOf(a, "stock_locations").filter(inShop(shop)).map((l) => l.id)), () => null)
const web = (x: unknown) => { const u = text(x); return u && /^https?:\/\//.test(u) && URL.canParse(u) ? u : null }
/** What people may see of a product. The rest of its notes stays here: they can hold what the brand paid for it. */
function goodsOf(p: Doc, places: Set<string> | null) {
  const stock = (v: Doc) => (!places || !v.manage_inventory || !v.inventory_items?.length ? null : Math.max(0, Math.min(...(v.inventory_items as Doc[]).map((i) =>
    Math.floor(((i.inventory?.location_levels ?? []) as Doc[]).filter((l) => places.has(l.location_id)).reduce((n, l) => n + (number(l.stocked_quantity) ?? 0) - (number(l.reserved_quantity) ?? 0), 0) / (number(i.required_quantity) || 1))))))
  const variants = (p.variants ?? []) as Doc[], prices: Record<string, { from: number; to: number }> = {}, counted = variants.map(stock).filter((n) => n !== null)
  // What anybody pays for one. Prices for a region, a group of customers or a quantity are left out.
  for (const x of variants.flatMap((v) => (v.prices ?? []) as Doc[])) {
    const amount = number(x.amount), was = prices[x.currency_code]
    if (amount === null || Object.keys(x.rules ?? {}).length || (number(x.min_quantity) ?? 1) > 1) continue
    prices[x.currency_code] = { from: Math.min(amount, was?.from ?? amount), to: Math.max(amount, was?.to ?? amount) }
  }
  const left = counted.length ? counted.reduce((a, b) => a + b, 0) : null, pictures = [...new Set([p.thumbnail, ...((p.images ?? []) as Doc[]).map((i) => i.url)].flatMap((u) => web(u) ?? []))]
  return { id: String(p.id), title: String(p.title), handle: text(p.handle), status: String(p.status), kinds: variants.length, prices, stock: left, pictures, brand: text(p.metadata?.cetech_brand), code: variants.map(codeOf).find(Boolean) ?? null, facts: factsOf(p, left) }
}
export type Goods = ReturnType<typeof goodsOf>
/** The channel's products, by name. */
export async function productsOf(shop: Shop, { page = 1, q = "" } = {}) {
  const [found, places] = await Promise.all([ask("products", { "sales_channel_id[]": shop.channel, order: "title", limit: String(PRODUCTS), offset: String((page - 1) * PRODUCTS), ...(q ? { q } : {}), fields: GOODS }), placesOf(shop)])
  return { products: listOf(found, "products").filter(inShop(shop)).map((p) => goodsOf(p, places)), page, more: page * PRODUCTS < (number(found?.count) ?? 0) }
}
/** Null when there is no such product, and just the same when it is another brand's. */
export async function productOf(shop: Shop, id: string) {
  if (!/^\w[\w-]{0,99}$/.test(id)) return null
  const [found, places] = await Promise.all([ask("products", { fields: GOODS }, id), placesOf(shop)]), p = found?.product as Doc | undefined
  return p && p.id === id && inShop(shop)(p) ? goodsOf(p, places) : null
}
/** The products looked at to say what their pages lack: the newest, because those are being worked on. */
const LOOKED_AT = 300, KEPT = 5 * 60_000
type Looked = Pick<Goods, "id" | "title" | "code" | "pictures" | "facts">
const kept = new Map<number, { at: number; channel: string; found: { all: Looked[]; count: number } }>()
/** What is still to do on the product pages, a line for each part of each product, so that a team can sort it by its own name. */
export async function pageWorkOf(shop: Shop) {
  const { all } = await pageFactsOf(shop), line = (x: (string | null)[]) => x.map(cell).join(",")
  return `\uFEFF${[line(["Number", "Product", "Part of its page", "State", "Needed", "What to do", "Who", "Where"]), ...all.flatMap((p) => FACTS.flatMap((f) => { const x = p.facts[f.id]!; return x.state === "there" ? [] : [line([p.code, p.title, f.name, x.state === "thin" ? "Could be better" : "Missing", f.needed ? "Yes" : "Good to have", x.say ?? null, f.who, f.from])] }))].join("\r\n")}\r\n`
}
export async function pageFactsOf(shop: Shop) {
  const had = kept.get(shop.id)
  if (had && had.channel === shop.channel && Date.now() - had.at < KEPT) return had.found
  const places = await placesOf(shop), all: Looked[] = [], end = Date.now() + LONGEST
  let count = 0
  for (let offset = 0; offset < LOOKED_AT && Date.now() < end; offset += PRODUCTS) {
    const answer = await ask("products", { "sales_channel_id[]": shop.channel, "status[]": "published", order: "-created_at", limit: String(PRODUCTS), offset: String(offset), fields: GOODS }), rows = listOf(answer, "products")
    count = number(answer?.count) ?? rows.length
    all.push(...rows.filter(inShop(shop)).filter((p) => p.status === "published").map((p) => goodsOf(p, places)).map(({ id, title, code, pictures, facts }) => ({ id, title, code, pictures: pictures.slice(0, 1), facts })))
    if (rows.length < PRODUCTS) break
  }
  const found = { all, count }
  kept.set(shop.id, { at: Date.now(), channel: shop.channel, found })
  return found
}

// ---- At a glance ----
const WEEK = 7
/** Everything of the last days that somebody has to do something with, by what that is, and whoever has waited longest first. `all`: every order of these days was looked at. */
export const QUEUE_DAYS = 90
export const QUEUES = ["pack", "money", "send", "look", "way"] as const satisfies Todo[]
export type Queue = (typeof QUEUES)[number]
export async function queuesOf(shop: Shop) {
  const { orders, on } = await walk(shop, { list: "queues", from: since(QUEUE_DAYS) }), found = Object.fromEntries(QUEUES.map((q) => [q, []])) as unknown as Record<Queue, (Short & { choices: string[] })[]>
  for (const o of orders) { const s = short(shop)(o), todo = todoOf(s) as Queue; found[todo]?.push({ ...s, choices: ((o.shipping_methods ?? []) as Doc[]).flatMap((m) => text(m.name) ?? []) }) }
  for (const list of Object.values(found)) list.sort((a, b) => a.at.localeCompare(b.at))
  return { ...found, all: !on }
}
/** Medusa's own page of an order, where staff pack, send and pay back. Only when people can reach it by the address this server uses. */
export function inMedusa(id: string) {
  const { MEDUSA_URL: url } = process.env
  return url && URL.canParse(url) && new URL(url).protocol === "https:" ? `${url.replace(/\/+$/, "")}/app/orders/${encodeURIComponent(id)}` : null
}
/** What somebody wants to know first thing in the morning: how this week went beside the last one. */
export async function glanceOf(shop: Shop) {
  const { orders, on } = await walk(shop, { list: "short", from: since(2 * WEEK) }), week = since(WEEK), before = since(2 * WEEK)
  const all = orders.map(short(shop)).filter((o) => o.status !== "canceled"), now = all.filter((o) => o.at >= week), last = all.filter((o) => o.at < week && o.at >= before), money: Record<string, number> = {}
  if (shop.money) for (const o of now) money[o.currency] = Math.round(((money[o.currency] ?? 0) + (o.total ?? 0)) * 1000) / 1000
  return { orders: now.length, before: last.length, money: shop.money ? money : null, all: !on }
}

// ---- Over the web: /api/shops/<number>/… ----
const asked = (req: PayloadRequest, name: string) => req.searchParams.get(name)?.trim() || undefined
/** What came in the address, or nothing when it doesn't fit. */
export const wish = {
  number: (x?: string) => { const n = Number(x?.replace(/^#/, "")); return Number.isSafeInteger(n) && n > 0 ? n : undefined },
  status: (x?: string) => (x && Object.hasOwn(STATES, x) ? x : undefined),
  before: (x?: string) => (x && Number.isFinite(Date.parse(x)) ? new Date(x).toISOString() : undefined),
  days: (x?: string) => PERIODS.find((d) => String(d) === x) ?? 30,
  page: (x?: string) => (/^[1-9]\d{0,3}$/.test(x ?? "") ? Number(x) : 1),
}
export const PRIVATE = { "cache-control": "private, no-store" }
const get = (path: string, work: (req: PayloadRequest, shop: Shop) => Promise<object>, asked?: Permission): Endpoint => ({ path: `/:id${path}`, method: "get", handler: async (req) => {
  try {
    const body = await work(req, await shopOf(req.payload, req.user, Number(req.routeParams?.id), asked))
    return body instanceof Response ? body : Response.json(body, { headers: PRIVATE })
  } catch (error) {
    if (!(error instanceof Say)) throw error
    return Response.json({ errors: [{ message: error.message }] }, { status: error.status, headers: PRIVATE })
  }
} })
export const orderEndpoints: Endpoint[] = [
  get("/orders", (req, shop) => {
    const typed = asked(req, "number"), number = wish.number(typed)
    if (typed && !number) throw new Say(400, "An order number has only digits.")
    return ordersOf(shop, { number, status: wish.status(asked(req, "status")), before: wish.before(asked(req, "before")) })
  }),
  get("/orders.csv", async (req, shop) => {
    if (!may(req.user, shop.id, "orders.download")) throw new Say(403, "You may not download the orders of this shop.")
    const days = wish.days(asked(req, "days"))
    await noted(req, { shop: shop.id, what: "download" })
    return new Response(await sheetOf(shop, days), { headers: { ...PRIVATE, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${shop.key}-orders-${since(days).slice(0, 10)}-to-${new Date().toISOString().slice(0, 10)}.csv"` } })
  }),
  get("/orders/:order", async (req, shop) => {
    const order = await orderOf(shop, String(req.routeParams?.order))
    if (!order) throw new Say(404, "There is no such order in this shop.")
    await noted(req, { shop: shop.id, what: "order", order: orderName(order) })
    return { order }
  }),
  get("/customers", async (req, shop) => { await noted(req, { shop: shop.id, what: "customers" }); return customersOf(shop) }, "customers.see"),
  get("/product-pages.csv", async (_, shop) => new Response(await pageWorkOf(shop), { headers: { ...PRIVATE, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${shop.key}-product-pages-${new Date().toISOString().slice(0, 10)}.csv"` } }), "products.see"),
  get("/products", (req, shop) => productsOf(shop, { page: wish.page(asked(req, "page")), q: asked(req, "q")?.slice(0, 100) }), "products.see"),
  get("/order-counts", (req, shop) => countsOf(shop, wish.days(asked(req, "days")))),
]

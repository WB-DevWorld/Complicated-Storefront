import type { Storefront } from "./config"
import type { Cart, Line, Product, Variant } from "./medusa"
import type { text } from "./text"
import { fill } from "@/text/seo"

/**
 * Which company sells a product here. ERPNext decides it, and the Bridge sends it as
 * `cetech_sellers`: sales channel, then currency, then company. A shop and a currency without an
 * entry have no seller, so nobody can buy it there. An empty or missing field means one company
 * sells everywhere, named in `company_name`.
 */
const word = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null)
type Meta = Record<string, unknown> | null | undefined
const named = (v: unknown) => word(typeof v === "object" && v ? (v as Meta)!.company_name ?? (v as Meta)!.company : v)
const coded = (v: unknown) => (typeof v === "object" && v ? word((v as Meta)!.company) : null)
const listed = (m: Meta) => { const v = m?.cetech_sellers; return typeof v === "object" && v && Object.keys(v).length ? (v as Record<string, Record<string, unknown> | undefined>) : null }

export function sellerFor(s: Storefront, currency: string, p: Pick<Product, "metadata">, v?: Pick<Variant, "metadata"> | null): { sold: boolean; name: string | null; code?: string | null } {
  // A variant that has the field, empty or not, speaks for itself. The product's is its first variant's.
  const all = v?.metadata && "cetech_sellers" in v.metadata ? listed(v.metadata) : listed(p.metadata)
  if (!all) return { sold: true, name: word(p.metadata?.company_name), code: word(p.metadata?.company) }
  const channel = s.medusa.salesChannelId
  // Without its channel the shop can't tell which entry is its own. It names nobody, and Medusa still decides.
  if (!channel) return { sold: true, name: null }
  const entry = all[channel]?.[currency.toLowerCase()]
  return entry ? { sold: true, name: named(entry), code: coded(entry) } : { sold: false, name: null }
}
/**
 * Whose goods these are, in one word to compare: the seller place of another business, which our back end writes on its
 * offers (`core.place`), or what ERPNext calls the company. Undefined: nobody is named, so it is the shop's own company.
 */
export function sellerKey(s: Storefront, currency: string, p: Pick<Product, "metadata">, v?: Pick<Variant, "metadata"> | null): { by: "place" | "company"; is: string } | undefined {
  const place = word((p.metadata?.core as Meta)?.place), { code, name } = sellerFor(s, currency, p, v), company = code ?? name
  return place ? { by: "place", is: place } : company ? { by: "company", is: company } : undefined
}
/** The seller Medusa wrote on a line of a basket or an order. */
export const sellerOn = (l: Pick<Line, "metadata">) => named(l.metadata?.cetech_seller)

/** Who sells it, in one sentence: also through whose shop, where the company has another name than the shop. */
export const soldLine = ({ shop, t }: { shop: Pick<Storefront, "name">; t: Pick<ReturnType<typeof text>, "soldBy" | "soldThrough"> }, sellers: string[]) =>
  sellers.every((x) => x.toLowerCase() === shop.name.toLowerCase()) ? `${t.soldBy} ${sellers.join(", ")}` : fill(t.soldThrough, { seller: sellers.join(", "), shop: shop.name })

/** Whether a product may go to a country: goods that leave the shop's own country need the PIM's "yes". "ask" is also the seller's wish to be asked before anybody orders. */
export function sendTo(s: Storefront, country: string, p: Pick<Product, "metadata">): "yes" | "ask" | "no" {
  const { shipsFrom } = s.medusa, home = !shipsFrom || shipsFrom === country
  const answer = home ? "yes" : (p.metadata?.cetech_handling as Meta)?.sent_abroad
  if (answer !== "yes" && answer !== "ask_first") return "no"
  return answer === "ask_first" || wishFor(s, p) === "ask_first" ? "ask" : "yes"
}
/** What the seller wants for the delivery of one product, sent by the Bridge: one word for every shop, or a word for each sales channel that has one. Nothing means the shop's usual way. */
function wishFor(s: Storefront, p: Pick<Product, "metadata">) {
  const wish = p.metadata?.cetech_delivery_wish
  return typeof wish === "object" && wish ? (wish as Meta)![s.medusa.salesChannelId ?? ""] : wish
}
/** Whether a customer has to come for it. The two words mean the same to them: it can be bought, and nobody brings it. */
export const collected = (s: Storefront, p: Pick<Product, "metadata">) => ["pick_up_only", "not_delivered"].includes(wishFor(s, p) as string)

/**
 * The seller place of another business, which our back end writes on its offers and its delivery choices in Medusa (`core.place`).
 * Null for the shop's own. Undefined in a shop with one seller, where nobody asks.
 */
export const placeOn = (s: Partial<Pick<Storefront, "marketplace">>, x: { metadata?: Meta }) => (s.marketplace ? word((x.metadata?.core as Meta)?.place) : undefined)
/** Who sells a line, as a customer reads it. The name of another business comes with its offer. Beside those, goods that name nobody are the shop's own. */
export const soldAs = (s: Storefront, currency: string, p: Pick<Product, "metadata">, v?: Pick<Variant, "metadata"> | null) =>
  placeOn(s, p) ? word((p.metadata?.core as Meta)?.seller) : sellerFor(s, currency, p, v).name ?? (s.marketplace ? s.name : null)
/** What one seller has in a basket. A shop with one seller has one group with everything in it. */
export type Group = { place?: string | null; seller: string | null; /** Their ids. */ lines: string[]; collect: boolean; companies: string[] }

/** By who came into the basket first. Medusa gives the lines in another order each time, and the sellers must not change places while somebody chooses. */
const inOrder = (groups: Group[]) => { const first = (g: Group) => g.lines.reduce((a, b) => (b < a ? b : a)); return groups.sort((a, b) => (first(a) < first(b) ? -1 : 1)) }

/** What stops this basket from being paid, whether something in it has to be collected (`collect`), and who sells what is in it: names for the customer, and the short words Medusa has for them. `groups` has the same for each seller. `products` are read fresh from Medusa. */
export function review(s: Storefront, country: string, c: Pick<Cart, "items" | "currency_code">, products: Product[]) {
  const names = new Set<string>(), companies = new Set<string>()
  const groups = new Map<string | null | undefined, Group>(), stopped = { collect: false, sellers: [], companies: [], groups: [] }
  for (const line of c.items) {
    const p = products.find((x) => x.id === line.product_id), v = p?.variants.find((x) => x.id === line.variant_id)
    // Without a price it is not sold, whoever put it in the basket and however.
    if (!p || !v || !(line.unit_price > 0)) return { stop: "not_sold" as const, ...stopped }
    const seller = sellerFor(s, c.currency_code, p, v)
    if (!seller.sold) return { stop: "not_sold" as const, ...stopped }
    if (sendTo(s, country, p) !== "yes") return { stop: "not_sent" as const, ...stopped }
    const place = placeOn(s, p), group = groups.get(place) ?? { place, seller: null, lines: [], collect: false, companies: [] }
    groups.set(place, group); group.lines.push(line.id); group.collect ||= collected(s, p)
    const name = sellerOn(line) ?? soldAs(s, c.currency_code, p, v)
    if (name) { names.add(name); group.seller ??= name }
    const company = coded(line.metadata?.cetech_seller) ?? seller.code
    if (company) { companies.add(company); if (!group.companies.includes(company)) group.companies.push(company) }
  }
  return { stop: null, collect: [...groups.values()].some((g) => g.collect), sellers: [...names], companies: [...companies], groups: inOrder([...groups.values()]) }
}

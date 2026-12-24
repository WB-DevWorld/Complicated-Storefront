import type { Storefront } from "./config"
import type { Delivery } from "./medusa"
import type { text } from "./text"

/**
 * Medusa's delivery choices. A choice is known by the end of its code, because the start is the
 * selling company's. The plain "-delivery" choice is the old flat price to any address: cheaper than
 * the real ones, and never offered.
 */
export const offered = (list: Delivery[]) => list.filter((o) => !o.type?.code.endsWith("-delivery") && priceOf(o) !== undefined)
/**
 * What this shop offers this basket. Medusa lists every seller's choices, each code starting with the
 * seller's short word: a basket gets those of its one seller, or of the one who brings goods of
 * several together. The shop's settings leave out a way to pay for delivery that is switched off,
 * and regions where the rider isn't paid. A delivery inside one region isn't offered to an address in
 * another, which Medusa doesn't check. Before there is an address, ask for "any" region.
 */
export function offeredFor(s: Pick<Storefront, "delivery">, basket: { companies: string[]; region?: string | null }, list: Delivery[], where: "address" | "any" = "address") {
  const { ways, riderRegions, mixedBy } = s.delivery, by = basket.companies.length > 1 ? mixedBy : basket.companies[0]
  const all = offered(list), own = all.filter((o) => o.type?.code.startsWith(`${by}-`))
  // A seller without choices of its own sends its goods with another's.
  return (own.length ? own : all).filter((o) => {
    if (where === "address" && basket.region && (onlyIn(o) ?? basket.region) !== basket.region) return false
    if (byRider(o)) return ways.includes("rider") && (!riderRegions || where === "any" || riderRegions.includes(basket.region ?? ""))
    return ways.includes("order") || Boolean(o.type?.code.endsWith("-pickup"))
  })
}
export const priceOf = (o: Delivery) => o.amount ?? o.calculated_price?.calculated_amount
/** What Medusa will say about a choice in figures (its `cetech_delivery`). Until then only the words of its description do. */
export function termsOf(o: Delivery) {
  const m = o.metadata?.cetech_delivery
  if (typeof m !== "object" || m === null) return {}
  const { area, order_by, free_before } = m as { area?: unknown; order_by?: unknown; free_before?: unknown }
  // A delivery that is free for this basket has to be paid earlier in the day.
  const before = priceOf(o) === 0 && !byRider(o) && free_before ? free_before : order_by
  const { province, inside } = (typeof area === "object" && area !== null ? area : {}) as { province?: unknown; inside?: unknown }
  return { province: typeof province === "string" ? province : undefined, inside: typeof inside === "boolean" ? inside : undefined, before: typeof before === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(before) ? before : undefined }
}
/** The one region a driver brings this to, or undefined. Medusa's own fact goes first; until it sends that, its name says "delivery in ... from". */
function onlyIn(o: Delivery) {
  const { province, inside } = termsOf(o)
  if (province) return inside ? province : undefined
  return /-delivery-(same|next)-day$/.test(o.type?.code ?? "") ? o.name.match(/ delivery in (.+?)(?: from |$)/i)?.[1] : undefined
}
export const byBus = (o: Delivery) => Boolean(o.type?.code.endsWith("-delivery-station"))
/** Nothing on the order, and not free: the customer pays the rider. */
export const byRider = (o: Delivery) => Boolean(o.type?.code.endsWith("-delivery-rider"))
/** The same on a basket or an order, which keep only the name of the choice. Medusa's guide promises these words in it. */
export const riderPaid = (c: { shipping_methods?: { name: string; amount: number }[] }) =>
  Boolean(c.shipping_methods?.some((m) => !Number(m.amount) && /paid to the rider/i.test(m.name)))

/**
 * Medusa's words are English only. Other languages use ours, or Medusa's for a choice we don't know.
 * Picking up says ours in English too: Medusa's "Collect it yourself, free" doesn't say to wait until the order is ready.
 */
export function wordsFor(o: Delivery, t: ReturnType<typeof text>, lang: string) {
  const code = o.type?.code ?? "", pickup = code.endsWith("-pickup")
  const own = { name: o.name, description: pickup ? t.pickupBody : o.type?.description }
  if (lang === "en") return own
  if (code.endsWith("-delivery-same-day")) return { name: t.sameDay, description: t.sameDayBody }
  if (code.endsWith("-delivery-next-day")) return { name: t.nextDay, description: t.nextDayBody }
  if (byRider(o)) { const region = o.name.match(/^Delivery in (.+?) from /)?.[1]; return { name: region ? `${t.byRider} (${region})` : t.byRider, description: t.byRiderBody } }
  if (byBus(o)) return { name: t.byBus, description: t.byBusBody }
  if (pickup) return { ...own, name: t.pickup }
  return own
}

// The bus station travels at the start of the second address line, so staff see it on the order.
const START = "Bus station: "
export function stationOf(line: string | null | undefined) {
  if (!line?.startsWith(START)) return { station: "", rest: line ?? "" }
  const [station = "", ...rest] = line.slice(START.length).split("; ")
  return { station, rest: rest.join("; ") }
}
export function withStation(line: string | null | undefined, station: string) {
  const { rest } = stationOf(line)
  return station ? `${START}${station.replaceAll(";", ",")}${rest && `; ${rest}`}` : rest
}

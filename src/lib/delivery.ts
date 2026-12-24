import type { Delivery } from "./medusa"
import type { text } from "./text"

/**
 * Medusa's delivery choices. A choice is known by the end of its code, because the start is the
 * selling company's. The plain "-delivery" choice is the old flat price to any address: cheaper than
 * the real ones, and never offered.
 */
export const offered = (list: Delivery[]) => list.filter((o) => !o.type?.code.endsWith("-delivery") && priceOf(o) !== undefined)
export const priceOf = (o: Delivery) => o.amount ?? o.calculated_price?.calculated_amount
/** What Medusa will say about a choice in figures (its `cetech_delivery`). Until then only the words of its description do. */
export function termsOf(o: Delivery) {
  const m = o.metadata?.cetech_delivery
  if (typeof m !== "object" || m === null) return {}
  const { area, order_by: before } = m as { area?: unknown; order_by?: unknown }
  const { province, inside } = (typeof area === "object" && area !== null ? area : {}) as { province?: unknown; inside?: unknown }
  return { province: typeof province === "string" ? province : undefined, inside: typeof inside === "boolean" ? inside : undefined, before: typeof before === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(before) ? before : undefined }
}
/** The customer pays the rider at the door, so nothing is due with the order, and that is not "free". */
export const byRider = (o: Delivery) => Boolean(o.type?.code.endsWith("-delivery-rider"))
export const byBus = (o: Delivery) => Boolean(o.type?.code.endsWith("-delivery-station"))

/** Medusa's words are English only. Other languages use ours, or Medusa's for a choice we don't know. */
export function wordsFor(o: Delivery, t: ReturnType<typeof text>, lang: string) {
  const own = { name: o.name, description: o.type?.description }
  if (lang === "en") return own
  const code = o.type?.code ?? ""
  if (code.endsWith("-delivery-same-day")) return { name: t.sameDay, description: t.sameDayBody }
  if (code.endsWith("-delivery-next-day")) return { name: t.nextDay, description: t.nextDayBody }
  if (byBus(o)) return { name: t.byBus, description: t.byBusBody }
  if (code.endsWith("-pickup")) return { name: t.pickup, description: t.pickupBody }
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

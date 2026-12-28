import { dayAt, inTime, type Terms, zoneOf } from "./arrives"
import type { Language, Storefront } from "./config"
import { placeOn } from "./seller"
import { closedDates, daysOf, openOn, real, zoneSaid } from "./days-off"
import type { Delivery, Parcel, PastOrder } from "./medusa"
import { clock } from "./signals"
import type { text } from "./text"
import { fill } from "@/text/seo"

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
 * With goods that have to be collected (`collect`), only picking up is left.
 * Where several businesses sell, each gets its own choices (`place`): Medusa lists those of all sellers, also of one with nothing in the basket.
 */
export function offeredFor(s: Pick<Storefront, "delivery"> & Partial<Pick<Storefront, "marketplace">>, basket: { place?: string | null; companies: string[]; region?: string | null; collect?: boolean }, list: Delivery[], where: "address" | "any" = "address") {
  const { ways, riderRegions, mixedBy } = s.delivery, by = basket.companies.length > 1 ? mixedBy : basket.companies[0]
  const all = offered(list).filter((o) => !s.marketplace || placeOn(s, o) === (basket.place ?? null)), own = all.filter((o) => o.type?.code.startsWith(`${by}-`))
  // A seller without choices of its own sends its goods with another's.
  return (own.length ? own : all).filter((o) => {
    if (basket.collect && !byPickup(o)) return false
    if (where === "address" && basket.region && (onlyIn(o) ?? basket.region) !== basket.region) return false
    if (byRider(o)) return ways.includes("rider") && (!riderRegions || where === "any" || riderRegions.includes(basket.region ?? ""))
    return ways.includes("order") || byPickup(o)
  })
}
export const priceOf = (o: Delivery) => o.amount ?? o.calculated_price?.calculated_amount
/** What Medusa says about a choice in figures (its `cetech_delivery`). Without them only the words of its description do. */
export function termsOf(o: Delivery) {
  const m = o.metadata?.cetech_delivery
  if (typeof m !== "object" || m === null) return {}
  const { area, order_by, free_before, counted_from, included, arrives } = m as Record<string, unknown>
  // A delivery that is free for this basket has to be paid earlier in the day.
  const before = priceOf(o) === 0 && !byRider(o) && free_before ? free_before : order_by
  const { province, inside } = (typeof area === "object" && area !== null ? area : {}) as { province?: unknown; inside?: unknown }
  return { province: typeof province === "string" ? province : undefined, inside: typeof inside === "boolean" ? inside : undefined, before: typeof before === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(before) ? before : undefined, /** Whether the hour is for paying or for ordering. */ pay: counted_from === "payment" ? true : counted_from === "order" ? false : undefined,
    /** Whether the minute named still counts. */ included: included === true || undefined, /** What it promises. */ arrives: arrives === "same_day" || arrives === "next_working_day" ? arrives : undefined }
}
const word = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : undefined)
/**
 * Medusa's own short name and French conditions. `edited`: somebody changed the English by hand, so that Medusa has no
 * French that says the same. Then the English is true and ours may not be.
 */
function wordsOf(o: Delivery, lang: string) {
  const { short_name, description_fr } = (o.metadata?.cetech_delivery ?? {}) as Record<string, unknown>, french = word(description_fr)
  const names = typeof short_name === "object" && short_name !== null ? (short_name as Record<string, unknown>) : undefined
  return { short: word(names?.[lang]), french, edited: Boolean(names) && !french }
}
/** The one region a driver brings this to, or undefined. Medusa's own fact goes first; until it sends that, its name says "delivery in ... from". */
function onlyIn(o: Delivery) {
  const { province, inside } = termsOf(o)
  if (province) return inside ? province : undefined
  return /-delivery-(same|next)-day$/.test(o.type?.code ?? "") ? o.name.match(/ delivery in (.+?)(?: from |$)/i)?.[1] : undefined
}
export const byPickup = (o: Delivery) => Boolean(o.type?.code.endsWith("-pickup"))
export const byBus = (o: Delivery) => Boolean(o.type?.code.endsWith("-delivery-station"))
/** Nothing on the order, and not free: the customer pays the rider. */
export const byRider = (o: Delivery) => Boolean(o.type?.code.endsWith("-delivery-rider"))
/** The same for all of a basket or an order, which keep only the name of the choice. Medusa's guide promises these words in it. */
export const riderPaid = (c: { shipping_methods?: { name: string; amount: number }[] }) =>
  Boolean(c.shipping_methods?.length && c.shipping_methods.every(toRider))
export const toRider = (m: { name: string; amount: number }) => !Number(m.amount) && /paid to the rider/i.test(m.name)
/** The customer comes for it. Its name begins with "Pick up" in Medusa, which has no other word for it on an order. */
export const pickedUp = (c: { shipping_methods?: { name: string }[] }) => Boolean(c.shipping_methods?.length && c.shipping_methods.every((m) => /^pick up\b/i.test(m.name)))
type Parcels = Partial<Pick<PastOrder, "fulfillment_status" | "fulfillments" | "shipping_methods">>
/** Staff set the goods aside and pressed "Ready to Collect" in ERPNext (`cetech_ready_to_collect`). Without that mark Medusa only knows that somebody packed them, which can be too early to come. */
export const readyToCollect = (o: Parcels) => o.fulfillment_status === "fulfilled" && pickedUp(o) && Boolean(o.fulfillments?.some((f) => !f.canceled_at && f.metadata?.cetech_ready_to_collect))
/** The first of the last days of these parcels, without those that staff took back. */
export const lastDay = (parcels: Parcel[]) => parcels.filter((f) => !f.canceled_at).map((f) => f.metadata?.cetech_collect_by).filter(real).sort()[0]
/** The last day to come for an order that is ready, as 2027-01-31. ERPNext says it when staff set the goods aside (`cetech_collect_by`), and only for a shop that keeps goods for a number of days. */
export function collectBy(o: Parcels) {
  if (!readyToCollect(o)) return undefined
  return lastDay(o.fulfillments ?? [])
}

/**
 * Medusa's words are English only. Other languages use ours, or Medusa's for a choice we don't know.
 * Picking up says ours in English too: Medusa's "Collect it yourself, free" doesn't say to wait until the order is ready.
 */
export function wordsFor(o: Delivery, t: ReturnType<typeof text>, lang: string) {
  const code = o.type?.code ?? "", pickup = code.endsWith("-pickup")
  const own = { name: o.name, description: pickup ? t.pickupBody : o.type?.description }
  if (lang === "en") return own
  const { french, edited } = wordsOf(o, lang), { name, description } = oursFor(o, t, code, own)
  return { name, description: pickup ? own.description : lang === "fr" && french ? french : edited ? own.description : description }
}
function oursFor(o: Delivery, t: ReturnType<typeof text>, code: string, own: { name: string; description?: string }) {
  if (code.endsWith("-delivery-same-day")) return { name: t.sameDayName, description: t.sameDayBody }
  if (code.endsWith("-delivery-next-day")) return { name: t.nextDay, description: t.nextDayBody }
  if (byRider(o)) { const region = o.name.match(/^Delivery in (.+?) from /)?.[1]; return { name: region ? `${t.byRider} (${region})` : t.byRider, description: t.byRiderBody } }
  if (byBus(o)) return { name: t.byBus, description: t.byBusBody }
  if (code.endsWith("-pickup")) return { ...own, name: t.pickup }
  return own
}

const TIME = String.raw`(\d{1,2})(?::(\d\d))? ?([ap])\.?m\b`
/**
 * Until when to order or pay, and what happens after that, if Medusa says it in figures or in words that
 * can be read in one way only. A free delivery has its own hour, which stands in the sentence about it.
 */
function cutOff(o: Delivery) {
  const said = o.type?.description ?? "", free = said.match(/\bfree on orders[^.]*/i)?.[0] ?? "", rest = said.replace(free, "")
  const hour = (words: string) => words.match(new RegExp(String.raw`\b(placed|ordered|order|paid|pay) (?:by|before) ${TIME}`, "i"))
  const isFree = priceOf(o) === 0 && !byRider(o), forFree = isFree ? hour(free) : null, words = forFree ? free : rest, hours = new Set([...words.matchAll(new RegExp(TIME, "gi"))].map(([, h, m = "00", half]) => h + m + half))
  // Two hours, such as another one on Saturdays, are more than this can say.
  const found = hours.size !== 1 ? null : forFree ?? (isFree && /\bpaid\b/i.test(free) ? null : hour(rest))
  const [, verb = "", h, m = "00", half] = found ?? [], before = termsOf(o).before ?? (h && `${String((Number(h) % 12) + (half!.toLowerCase() === "p" ? 12 : 0)).padStart(2, "0")}:${m}`)
  if (!before) return undefined
  const { included, arrives } = termsOf(o), late = /\blater (?:orders go|goes) the next working day\b/i.test(words) ? "working" as const : /\b(?:later orders|orders (?:paid )?after [\d: apm.]+) go (?:a|one working) day later\b/i.test(words) ? "day" as const
    : arrives && (arrives === "same_day" ? "working" as const : "day" as const)
  return { before, included, pay: termsOf(o).pay ?? /^pa/i.test(verb), late }
}
type Cut = NonNullable<ReturnType<typeof cutOff>>
const untilOf = ({ before, pay }: Pick<Cut, "before" | "pay">, t: ReturnType<typeof text>, lang: Language) => fill(pay ? t.cutPay : t.cutOrder, { time: clock(before, lang) })
const ruleOf = (cut: Cut, t: ReturnType<typeof text>, lang: Language) => `${untilOf(cut, t, lang)}${cut.late === "working" ? t.lateWorkingDay : cut.late === "day" ? t.lateDay : ""}.`

const dayKind = (o: Delivery) => o.type?.code.match(/-delivery-(same|next)-day$/)?.[1]
/** By which clock and days a choice goes. Undefined where nobody can tell the time zone. */
function whenOf(s: Pick<Storefront, "medusa" | "delivery">, o: Delivery) {
  const zone = zoneSaid([o]) ?? zoneOf(s.medusa.shipsFrom)
  return zone ? { zone, days: daysOf(s, [o]), closed: closedDates(s, [o]), open: openOn(o) } : undefined
}
/** Whether it comes on the next working day: Medusa's own fact goes first, then its sentence. */
const nextWorking = (o: Delivery) => termsOf(o).arrives === "next_working_day" || /\bthe next working day for orders\b/i.test(o.type?.description ?? "")
const nextToo = (list: Delivery[]) => list.some((o) => dayKind(o) === "next")
/**
 * The choices that can be kept now. Same-day delivery goes away once it is too late for today, or on a day without
 * delivery: it would cost more and come no sooner than its name says. Only while a delivery on the next day stands
 * beside it, so there is never a moment in which nobody can order.
 */
export function keptNow(s: Pick<Storefront, "medusa" | "delivery">, list: Delivery[], now = Date.now()) {
  if (!nextToo(list)) return list
  return list.filter((o) => {
    const cut = dayKind(o) === "same" && cutOff(o), when = cut && whenOf(s, o)
    if (!cut || !when) return true
    const { time, goes } = dayAt(when, now)
    return goes(0) && inTime(cut, time)
  })
}

/**
 * The hour of a delivery on the same or the next day, as sentences for the clock (arrives.ts). It goes by the
 * days of delivery (Medusa's, else `delivery.days`) and the dates without one, the same that `daysLine` says, and after
 * the hour by what Medusa says happens then. A delivery on the next working day names its day, and one for today says
 * only that it is too late when the next day stands `beside` it. Undefined where `note` of `shortFor` is all there is to say.
 */
export function clockOf(s: Pick<Storefront, "medusa" | "delivery">, o: Delivery, t: ReturnType<typeof text>, lang: Language, beside: Delivery[] = []): Terms | undefined {
  const day = dayKind(o), cut = day && cutOff(o), when = cut && whenOf(s, o)
  if (!cut || !when) return undefined
  const rule = ruleOf(cut, t, lang), until = untilOf(cut, t, lang), working = cut.late === "day" && nextWorking(o)
  const goes = nextToo(beside) ? "" : cut.late === "working" ? t.goesWorkingDay : cut.late === "day" ? t.goesDay : ""
  const say = day === "same" ? { rule, today: `${until} ${t.forToday}`, late: `${t.lateToday}${goes}.`, shut: `${t.shutToday}${cut.late === "working" ? goes : ""}.` }
    : { rule }
  return { before: cut.before, included: cut.included, ...when, say, ...(day === "next" && working && { dated: { before: `${until}${t.arrivesOn}`, after: `${cut.pay ? t.payNowFor : t.orderNowFor}${t.arrivesOn}`, lang } }) }
}
/** The same for what staff wrote themselves about people nearby (`signals.sameDay`), never on a day on which the shop delivers nothing. It says nothing about later orders, because staff didn't. */
export function clockNearby(s: Pick<Storefront, "medusa" | "signals" | "delivery" | "priceCountry">, t: ReturnType<typeof text>, lang: Language): Terms | undefined {
  const own = s.signals.sameDay, zone = zoneOf(s.medusa.shipsFrom ?? s.priceCountry), until = own && untilOf({ before: own.before, pay: false }, t, lang), goes = s.delivery.days
  return own && zone ? { before: own.before, zone, days: own.days.filter((d) => !goes || goes.includes(d)), closed: closedDates(s, []), say: { rule: `${until}.`, today: `${until} ${t.forToday}`, late: `${t.lateToday}.`, shut: `${t.shutToday}.` } } : undefined
}

/**
 * A choice in a few words: its short name, the one thing to know now (`note`), and the rest, which waits
 * behind a tap (`more`). Only what is certain is made shorter. The seller leaves the name when the same
 * page says who sells, and there is one: with several, the name says who sends. An hour that can't be
 * read keeps all of Medusa's words in sight. "Tomorrow" is never said, because Medusa counts working days.
 */
export function shortFor(o: Delivery, t: ReturnType<typeof text>, lang: Language, sellers: string[] = []): { name: string; note?: string; more?: string } {
  const words = wordsFor(o, t, lang), code = o.type?.code ?? "", said = o.type?.description ?? "", seller = sellers.length === 1 ? sellers[0]! : undefined
  let name = words.name
  if (seller && name.endsWith(` from ${seller}`)) name = name.slice(0, -` from ${seller}`.length)
  else if (seller) name = name.replace(` from ${seller}, `, ", ").replace(` at the ${seller} store`, " at the store")
  const region = onlyIn(o), day = code.match(/-delivery-(same|next)-day$/)?.[1]
  // The same thing in fewer words, under a heading that says "Delivery". A name that says more than day and region stays.
  if (day && region && (lang !== "en" || name.toLowerCase() === `${day}-day delivery in ${region}`.toLowerCase())) {
    if (day === "same") name = fill(t.sameDayIn, { region })
    else if (nextWorking(o)) name = fill(t.nextWorkingDayIn, { region })
  }
  const inside = byRider(o) && o.name.match(/^Delivery in (.+?) from .+, paid to the rider$/i)?.[1]
  if (inside && (lang !== "en" || name === `Delivery in ${inside}, paid to the rider`)) name = fill(t.riderIn, { region: inside })
  // Medusa's own short name doesn't say who sends. So it stands only where the page does.
  const { short } = wordsOf(o, lang)
  if (short && seller && o.name.includes(seller)) name = short
  if (code.endsWith("-pickup")) return { name, note: t.pickupNote }
  const found = cutOff(o), cut = found && ruleOf(found, t, lang)
  if (!cut && /\d ?[ap]\.?m\b|\d:\d\d/i.test(said)) return { name, note: words.description }
  const note = cut ?? (byBus(o) && /\bfare\b/i.test(said) ? t.busNote : byRider(o) && /\bprice before your order leaves\b/i.test(said) ? t.riderNote : undefined)
  return { name, note, more: words.description || undefined }
}

/** Whether the cheapest delivery with a price costs more than the goods, and whether picking up is free. Nothing to say when a delivery is free. */
export function dearDelivery(list: Delivery[], goods: number) {
  const sent = list.filter((o) => !o.type?.code.endsWith("-pickup") && !byRider(o)).map((o) => priceOf(o)!)
  return sent.length > 0 && Math.min(...sent) > goods ? { pickup: list.some((o) => o.type?.code.endsWith("-pickup") && priceOf(o) === 0) } : null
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

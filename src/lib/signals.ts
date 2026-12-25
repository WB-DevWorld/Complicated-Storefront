import { DAYS, type Day } from "@/settings/signals"
import { soldOf } from "@/measure/sold"
import { viewing } from "@/measure/viewing"
import { fill } from "@/text/seo"
import { zoneOf } from "./arrives"
import { closedDates, closedSoon, dateName, daysOf } from "./days-off"
import type { Language, Storefront } from "./config"
import type { Delivery } from "./medusa"
import type { OpenHours } from "./open-now"
import type { place } from "./page"
import type { text } from "./text"

type Where = Pick<ReturnType<typeof place>, "shop" | "country" | "lang">
/** A place to visit and delivery on the same day are for people where the goods are. */
export const near = ({ shop, country }: Pick<Where, "shop" | "country">) => { const home = shop.medusa.shipsFrom ?? shop.priceCountry; return !home || home === country }

/** What was really counted for a product, and only from the number staff chose. */
export function countsOf(shop: Storefront, product: string) {
  const { sold, viewing: watched } = shop.signals, pieces = sold && soldOf(shop, product)
  const people = watched && !shop.preview ? viewing(shop.id, product) : 0
  return {
    sold: sold && pieces && pieces >= sold.least ? { pieces, days: sold.days } : null,
    /** Whether the page should take part in the count, and the number when there are enough. */
    viewing: watched && !shop.preview ? { now: people >= watched.least ? people : null } : null,
  }
}

/** A figure that stays true while it grows: 10 432 becomes "10,000+", and 500 stays 500. */
export function roundly(n: number, lang: Language) {
  const step = 10 ** Math.max(0, String(n).length - 2), down = Math.floor(n / step) * step
  return `${down.toLocaleString(lang)}${down < n ? "+" : ""}`
}
export const customersOf = ({ shop, lang }: Pick<Where, "shop" | "lang">) => (shop.signals.customers ? roundly(shop.signals.customers, lang) : null)

// The first of January 2024 was a Monday.
const dayName = (d: Day, lang: Language, width: "long" | "short" = "long") => new Intl.DateTimeFormat(lang, { weekday: width, timeZone: "UTC" }).format(Date.UTC(2024, 0, 1 + DAYS.indexOf(d)))
/** "Monday – Friday, Sunday", from days in the order of the week. */
export function daysText(days: readonly Day[], lang: Language, width: "long" | "short" = "long") {
  const name = (d: Day) => { const x = dayName(d, lang, width); return x[0]!.toUpperCase() + x.slice(1) }
  const runs: Day[][] = []
  for (const d of days) { const last = runs.at(-1); if (last && DAYS.indexOf(last.at(-1)!) === DAYS.indexOf(d) - 1) last.push(d); else runs.push([d]) }
  return runs.map((r) => (r.length > 2 ? `${name(r[0]!)} – ${name(r.at(-1)!)}` : r.map(name).join(", "))).join(", ")
}

/** "We deliver Monday to Saturday. No deliveries on Friday 1 January." Nothing for a shop that named no days, for people elsewhere, or when nothing can be sent. */
export function daysLine(w: Where & { t: ReturnType<typeof text> }, choices: Delivery[], now = Date.now()) {
  const sent = choices.filter((o) => !o.type?.code.endsWith("-pickup"))
  if (!near(w) || !sent.length) return null
  const shut = closedSoon(w.shop, sent, now).map((d) => (w.lang === "fr" ? `le ${dateName(d, "fr")}` : dateName(d, w.lang)))
  return [usualDays(w, daysOf(w.shop, sent)), shut.length > 0 && fill(w.t.notOn, { days: new Intl.ListFormat(w.lang === "en" ? "en-GB" : w.lang).format(shut) })].filter(Boolean).join(" ") || null
}
function usualDays(w: Where & { t: ReturnType<typeof text> }, days: Day[] | undefined) {
  if (!days) return null
  const names = days.map((d) => dayName(d, w.lang)), oneRun = names.length > 2 && DAYS.indexOf(days.at(-1)!) - DAYS.indexOf(days[0]!) === names.length - 1
  return oneRun ? fill(w.t.deliverFromTo, { from: names[0]!, to: names.at(-1)! }) : fill(w.t.deliverOn, { days: new Intl.ListFormat(w.lang).format(names) })
}

/** Delivery on the day of the order, as staff promise it. */
export function sameDayOf(w: Where) {
  const s = w.shop.signals.sameDay
  return s && near(w) ? { areas: s.areas, before: clock(s.before, w.lang), days: daysText(s.days, w.lang, "short"), to: s.to } : null
}
/** 17:30 as people there write it. */
export function clock(time: string, lang: Language) {
  const [h = 0, m = 0] = time.split(":").map(Number)
  return new Intl.DateTimeFormat(lang, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(Date.UTC(2024, 0, 1, h, m)).replace("\u202f", " ")
}
/** The opening hours for the browser's clock (open-now.ts). Nothing where nobody can tell the time zone. Days without delivery are holidays as a rule, so on those it says nothing. */
export function openHoursOf(w: Where): OpenHours | null {
  const p = w.shop.signals.place, zone = zoneOf(w.shop.medusa.shipsFrom ?? w.shop.priceCountry ?? w.country)
  return p?.hours.length && zone && near(w) ? { zone, hours: p.hours.map(({ days, from, to }) => ({ days: [...days], from, to, until: clock(to, w.lang) })), unsure: closedDates(w.shop, []) } : null
}
/** The address, the way there, and when it is open. A day nobody named is closed. */
export function placeOf(w: Where, width: "long" | "short" = "long") {
  const p = w.shop.signals.place
  if (!p || !near(w)) return null
  const closed = DAYS.filter((d) => !p.hours.some((h) => h.days.includes(d)))
  return { address: p.address, map: p.map ?? `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: p.address })}`,
    hours: p.hours.map((h) => ({ days: daysText(h.days, w.lang, width), time: `${clock(h.from, w.lang)} – ${clock(h.to, w.lang)}` })), closed: p.hours.length && closed.length ? daysText(closed, w.lang, width) : null }
}

import { DAYS, type Day } from "@/settings/signals"
import { soldOf } from "@/measure/sold"
import { viewing } from "@/measure/viewing"
import type { Language, Storefront } from "./config"
import type { place } from "./page"

type Where = Pick<ReturnType<typeof place>, "shop" | "country" | "lang">
/** A place to visit and delivery on the same day are for people where the goods are. */
const near = ({ shop, country }: Pick<Where, "shop" | "country">) => { const home = shop.medusa.shipsFrom ?? shop.priceCountry; return !home || home === country }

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

/** "Monday – Friday, Sunday", from days in the order of the week. */
export function daysText(days: readonly Day[], lang: Language, width: "long" | "short" = "long") {
  // The first of January 2024 was a Monday.
  const name = (d: Day) => { const x = new Intl.DateTimeFormat(lang, { weekday: width, timeZone: "UTC" }).format(Date.UTC(2024, 0, 1 + DAYS.indexOf(d))); return x[0]!.toUpperCase() + x.slice(1) }
  const runs: Day[][] = []
  for (const d of days) { const last = runs.at(-1); if (last && DAYS.indexOf(last.at(-1)!) === DAYS.indexOf(d) - 1) last.push(d); else runs.push([d]) }
  return runs.map((r) => (r.length > 2 ? `${name(r[0]!)} – ${name(r.at(-1)!)}` : r.map(name).join(", "))).join(", ")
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
/** The address, the way there, and when it is open. A day nobody named is closed. */
export function placeOf(w: Where, width: "long" | "short" = "long") {
  const p = w.shop.signals.place
  if (!p || !near(w)) return null
  const closed = DAYS.filter((d) => !p.hours.some((h) => h.days.includes(d)))
  return { address: p.address, map: p.map ?? `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: p.address })}`,
    hours: p.hours.map((h) => ({ days: daysText(h.days, w.lang, width), time: `${clock(h.from, w.lang)} – ${clock(h.to, w.lang)}` })), closed: p.hours.length && closed.length ? daysText(closed, w.lang, width) : null }
}

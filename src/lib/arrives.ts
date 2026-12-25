import type { Day } from "@/settings/signals"

/**
 * What to say about a delivery now, by the clock where the goods are. The server writes every
 * sentence; which of them is true depends on the time, so the page can look again in the browser.
 */
export type Terms = {
  /** Until when, such as "15:00". */
  before: string
  /** Where the clock stands. */
  zone: string
  /** The days it goes, when somebody said so. Without them nobody can say "today". */
  days?: Day[]
  /** Dates without delivery, such as "2026-12-25". */
  closed?: string[]
  /**
   * `rule` is true at any time. `today` before the hour, `late` after it, `shut` on a day without delivery. `lateNext`
   * is `late` for a delivery on the next working day: only when tomorrow is one. On a Saturday it comes on Monday either way.
   */
  say: { rule: string; today?: string; late?: string; lateNext?: string; shut?: string }
}
const WEEK: Day[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

/** The time zones of a country, as the machine knows them. */
export function zonesOf(country: string | undefined): string[] {
  if (!country) return []
  const place = new Intl.Locale(`und-${country.toUpperCase()}`) as Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] }
  return place.getTimeZones?.() ?? place.timeZones ?? []
}
/** The one time zone of a country. Undefined for a country with several: nobody can tell which is the shop's. */
export function zoneOf(country: string | undefined): string | undefined {
  const zones = zonesOf(country)
  return zones.length === 1 ? zones[0] : undefined
}

export function arrives({ before, zone, days, closed, say }: Terms, now: number): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]))
  /** Whether anything is delivered today, or tomorrow (1). */
  const goes = (ahead: number) => { const d = new Date(Date.parse(`${p.year}-${p.month}-${p.day}T00:00Z`) + ahead * 86_400_000); return !closed?.includes(d.toISOString().slice(0, 10)) && (!days || days.includes(WEEK[(d.getUTCDay() + 6) % 7]!)) }
  if (!goes(0)) return say.shut ?? say.rule
  if (`${p.hour}:${p.minute}` < before) return (days && say.today) ?? say.rule
  return say.late ?? (days && goes(1) ? say.lateNext : undefined) ?? say.rule
}

/**
 * How far the shop's server is ahead of two clocks of the browser: `steady` counts from the page's start and nobody
 * can set it, `wall` is the visitor's own. The most that any page said is the nearest: a kept copy only says less.
 */
export type Ahead = { steady: number; wall: number }
export const ahead = (had: Ahead, now: number, steady: number, wall: number): Ahead => ({ steady: Math.max(had.steady, now - steady), wall: Math.max(had.wall, now - wall) })
/**
 * What time it may be. The first is the server's time and what has passed since. It misses the hours a phone slept, which
 * the second has, and the age of a page that was kept from earlier, which only the visitor's own clock can tell.
 */
export const times = (a: Ahead, steady: number, wall: number): number[] => [a.steady + steady, a.wall + wall, wall]
/** The sentence for the first of these times. The others can only make it more careful: they never bring back "today". */
export function arrivesBy(terms: Terms, [first, ...others]: number[]): string {
  const { today, rule } = terms.say, careful = (s: string) => (s === today ? 0 : s === rule ? 1 : 2)
  return others.map((t) => arrives(terms, t)).reduce((had, s) => (careful(s) > careful(had) ? s : had), arrives(terms, first!))
}

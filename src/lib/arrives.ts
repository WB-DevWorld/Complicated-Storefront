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
  /** `rule` is true at any time. `today` before the hour, `late` after it, `shut` on a day without delivery. */
  say: { rule: string; today?: string; late?: string; shut?: string }
}
const WEEK: Day[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

/** The one time zone of a country. Undefined for a country with several: nobody can tell which is the shop's. */
export function zoneOf(country: string | undefined): string | undefined {
  if (!country) return undefined
  const place = new Intl.Locale(`und-${country.toUpperCase()}`) as Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] }
  const zones = place.getTimeZones?.() ?? place.timeZones ?? []
  return zones.length === 1 ? zones[0] : undefined
}

export function arrives({ before, zone, days, closed, say }: Terms, now: number): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]))
  const date = `${p.year}-${p.month}-${p.day}`, day = WEEK[(new Date(`${date}T00:00Z`).getUTCDay() + 6) % 7]!
  if (closed?.includes(date) || (days && !days.includes(day))) return say.shut ?? say.rule
  return (`${p.hour}:${p.minute}` >= before ? say.late : days && say.today) ?? say.rule
}

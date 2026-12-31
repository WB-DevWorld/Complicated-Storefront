import type { Day } from "@/settings/signals"
import type { Language } from "./config"

/**
 * What to say about a delivery now, by the clock where the goods are. The server writes every
 * sentence; which of them is true depends on the time, so the page can look again in the browser.
 */
export type Terms = {
  /** Until when, such as "15:00". */
  before: string
  /** Whether the minute named still counts, as in "paid by 5:00". Else it is too late already. */
  included?: boolean
  /** Where the clock stands. */
  zone: string
  /** The days it goes, when somebody said so. Without them nobody can say "today". */
  days?: Day[]
  /** Dates without delivery, such as "2026-12-25". */
  closed?: string[]
  /** Dates with delivery, whatever `days` and `closed` say. */
  open?: string[]
  /**
   * `rule` is true at any time. `today` before the hour, `late` after it, `shut` on a day without delivery.
   */
  say: { rule: string; today?: string; late?: string; shut?: string }
  /** For a delivery on the next working day: the day it comes, in place of `{date}`. `before` the hour, and `after` it or when the hour makes no difference. */
  dated?: { before: string; after: string; lang: Language }
}
/** The most days without a delivery in a row. More than that is a mistake in a list. */
const MOST = 30, DAY = 86_400_000
/** "Friday 1 January", and "vendredi 1er janvier". */
export function dateName(date: string, lang: Language) {
  const said = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(date)).replace(",", "")
  return lang === "fr" ? said.replace(" 1 ", " 1er ") : said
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

/** When something happened, for a person in this country: the day and the hour, or the day alone where nobody can tell which hour it was there. */
export function momentIn(at: string, country: string, lang: string) {
  const zone = zoneOf(country)
  return new Date(at).toLocaleString(lang, zone ? { dateStyle: "long", timeStyle: "short", timeZone: zone } : { dateStyle: "long", timeZone: "UTC" })
}

/** Where the goods are: the date, the time, and whether anything is delivered so many days from now. */
export function dayAt({ zone, days, closed, open }: Pick<Terms, "zone" | "days" | "closed" | "open">, now: number) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]))
  const on = (ahead: number) => new Date(Date.parse(`${p.year}-${p.month}-${p.day}T00:00Z`) + ahead * DAY)
  const goes = (ahead: number) => { const d = on(ahead), date = d.toISOString().slice(0, 10); return open?.includes(date) || (!closed?.includes(date) && (!days || days.includes(WEEK[(d.getUTCDay() + 6) % 7]!))) }
  return { time: `${p.hour}:${p.minute}`, goes, /** The first day with a delivery, this many days from now or later. */ from: (ahead: number) => { for (let i = ahead; i < ahead + MOST; i++) if (goes(i)) return on(i).toISOString().slice(0, 10); return undefined } }
}
/** Whether the hour hasn't passed. */
export const inTime = ({ before, included }: Pick<Terms, "before" | "included">, time: string) => time < before || (Boolean(included) && time === before)
/** The day a delivery on the next working day comes, as ERPNext counts it (the Bridge's medusa/promise.py): a day after the payment, two after the hour, and then the first day with a delivery. */
function dayOf(terms: Terms, now: number) {
  const { before, dated } = terms
  if (!dated || !terms.days) return undefined
  const { time, from } = dayAt(terms, now), soon = from(1), late = from(2)
  if (!soon || !late) return undefined
  // `tight`: the hour still decides, so the sentence names it. In its last minute "before" would be wrong, and the day still holds.
  const tight = time < before && soon !== late, date = inTime(terms, time) ? soon : late
  return { date, tight, say: (tight ? dated.before : dated.after).replace("{date}", dateName(date, dated.lang)) }
}
/** The day a delivery would come if it were paid now, such as 2026-12-28. Undefined where nobody can tell. */
export function dayPromised(terms: Terms, now: number): string | undefined {
  if (!terms.days) return undefined
  if (terms.dated || !terms.say.today) return dayOf(terms, now)?.date
  const { time, goes, from } = dayAt(terms, now)
  return from(goes(0) && inTime(terms, time) ? 0 : 1)
}
export function arrives(terms: Terms, now: number): string {
  const { days, say } = terms, dated = dayOf(terms, now)
  if (dated) return dated.say
  const { time, goes } = dayAt(terms, now)
  if (!goes(0)) return say.shut ?? say.rule
  if (inTime(terms, time)) return (days && say.today) ?? say.rule
  return say.late ?? say.rule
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
  const dated = dayOf(terms, first!)
  if (dated) {
    const later = others.flatMap((x) => dayOf(terms, x) ?? []).reduce((had, x) => (x.date > had.date || (x.date === had.date && x.tight) ? x : had), dated)
    // A clock that is days ahead is wrong, or the page is that old. Then no day is safe to name.
    return Date.parse(later.date) - Date.parse(dated.date) > 7 * DAY ? terms.say.rule : later.say
  }
  const { today, rule } = terms.say, careful = (s: string) => (s === today ? 0 : s === rule ? 1 : 2)
  return others.map((t) => arrives(terms, t)).reduce((had, s) => (careful(s) > careful(had) ? s : had), arrives(terms, first!))
}

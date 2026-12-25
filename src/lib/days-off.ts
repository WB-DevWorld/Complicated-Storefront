import { DAYS } from "@/settings/signals"
import { zonesOf } from "./arrives"
import type { Language, Storefront } from "./config"
import type { Delivery } from "./medusa"

/** How many days before it customers hear of a day without delivery. */
const AHEAD = 7
const DAY = 86_400_000
const real = (date: unknown): date is string => typeof date === "string" && /^\d{4}-\d\d-\d\d$/.test(date) && new Date(`${date}T00:00Z`).toJSON()?.slice(0, 10) === date

/** The date where the goods are. In a country with several time zones, that of its first. */
function todayIn(country: string | undefined, now: number) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zonesOf(country)[0] ?? "UTC" }).format(now)
}

/** Every date without delivery that Medusa sends with a choice (`cetech_delivery.closed`, each a date or `{ date, name }`). What isn't a date is passed over. */
export function closedOn(o: Delivery): string[] {
  const list = (o.metadata?.cetech_delivery as { closed?: unknown } | null | undefined)?.closed
  return Array.isArray(list) ? list.map((x) => (typeof x === "object" && x !== null ? (x as { date?: unknown }).date : x)).filter(real) : []
}

/** Every date without delivery, from the shop's own list and from Medusa. */
export const closedDates = (s: Pick<Storefront, "delivery">, choices: Delivery[]) => [...new Set([...s.delivery.closed ?? [], ...choices.flatMap(closedOn)])]

/** The days without delivery to speak of now, from Medusa and from the shop's own list: today and the week after it. Not a weekday on which nothing is delivered anyway. */
export function closedSoon(s: Pick<Storefront, "delivery" | "medusa" | "priceCountry">, choices: Delivery[], now = Date.now()): string[] {
  const from = todayIn(s.medusa.shipsFrom ?? s.priceCountry, now), to = new Date(Date.parse(from) + AHEAD * DAY).toJSON().slice(0, 10)
  const usual = (date: string) => !s.delivery.days || s.delivery.days.includes(DAYS[(new Date(date).getUTCDay() + 6) % 7]!)
  return closedDates(s, choices).filter((d) => d >= from && d <= to && usual(d)).sort()
}

/** "Friday 1 January", and "vendredi 1er janvier". */
export function dateName(date: string, lang: Language) {
  const said = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(date)).replace(",", "")
  return lang === "fr" ? said.replace(" 1 ", " 1er ") : said
}

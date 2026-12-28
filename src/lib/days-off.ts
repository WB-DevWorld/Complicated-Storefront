import { type Day, DAYS } from "@/settings/signals"
import { zonesOf } from "./arrives"
import type { Storefront } from "./config"
import type { Delivery } from "./medusa"

/** How many days before it customers hear of a day without delivery. */
const AHEAD = 7
const DAY = 86_400_000
export const real = (date: unknown): date is string => typeof date === "string" && /^\d{4}-\d\d-\d\d$/.test(date) && new Date(`${date}T00:00Z`).toJSON()?.slice(0, 10) === date

/** What Medusa sends with a choice about its days. */
const factsOf = (o: Delivery) => (o.metadata?.cetech_delivery ?? {}) as { closed?: unknown; closed_weekdays?: unknown; open?: unknown; timezone?: unknown }
const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
/** The days it delivers: Medusa's own (`closed_weekdays`) go first, unless its choices differ or say nothing. Then the shop's setting. */
export function daysOf(s: Pick<Storefront, "delivery">, choices: Delivery[]): Day[] | undefined {
  const said = choices.flatMap((o) => { const off = factsOf(o).closed_weekdays; return Array.isArray(off) && off.every((d) => WEEKDAYS.includes(d as string)) ? [DAYS.filter((_, i) => !off.includes(WEEKDAYS[i]))] : [] })
  return said[0]?.length && said.every((d) => d.join() === said[0]!.join()) ? said[0] : s.delivery.days
}

/** The time zone Medusa names with a choice, if it names one that exists. */
export function zoneSaid(choices: Delivery[]): string | undefined {
  for (const { timezone } of choices.map(factsOf)) if (typeof timezone === "string" && timezone) try { return new Intl.DateTimeFormat("en", { timeZone: timezone }).resolvedOptions().timeZone } catch { /* Not a time zone. */ }
}

/** The date where the goods are: by the time zone Medusa names, else the country's. In a country with several, that of its first. */
const todayIn = (country: string | undefined, choices: Delivery[], now: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: zoneSaid(choices) ?? zonesOf(country)[0] ?? "UTC" }).format(now)

/** Each a date or `{ date, name }`. What isn't a date is passed over. */
const datesIn = (list: unknown): string[] =>
  Array.isArray(list) ? list.map((x) => (typeof x === "object" && x !== null ? (x as { date?: unknown }).date : x)).filter(real) : []
/** Every date without delivery that Medusa sends with a choice (`cetech_delivery.closed`). */
export const closedOn = (o: Delivery) => datesIn(factsOf(o).closed)
/** Single dates with delivery (`cetech_delivery.open`). They win over every closed day, a weekday and the shop's own list too. */
export const openOn = (o: Delivery) => datesIn(factsOf(o).open)

/** Every date without delivery, from the shop's own list and from Medusa, without those on which it delivers after all. */
export const closedDates = (s: Pick<Storefront, "delivery">, choices: Delivery[]) => {
  const open = choices.flatMap(openOn)
  return [...new Set([...(s.delivery.closed ?? []).filter((d) => !open.includes(d)), ...choices.flatMap((o) => { const its = openOn(o); return closedOn(o).filter((d) => !its.includes(d)) })])]
}

/** The days without delivery to speak of now, from Medusa and from the shop's own list: today and the week after it. Not a weekday on which nothing is delivered anyway. */
export function closedSoon(s: Pick<Storefront, "delivery" | "medusa" | "priceCountry">, choices: Delivery[], now = Date.now()): string[] {
  const from = todayIn(s.medusa.shipsFrom ?? s.priceCountry, choices, now), days = daysOf(s, choices), to = new Date(Date.parse(from) + AHEAD * DAY).toJSON().slice(0, 10)
  const usual = (date: string) => !days || days.includes(DAYS[(new Date(date).getUTCDay() + 6) % 7]!)
  return closedDates(s, choices).filter((d) => d >= from && d <= to && usual(d)).sort()
}

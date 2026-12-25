import type { Day } from "@/settings/signals"

/** When a store is open, for the browser: it knows the time, and a page that was made an hour ago doesn't. */
export type OpenHours = {
  zone: string
  /** `until` is `to` in the page's language. */
  hours: { days: Day[]; from: string; to: string; until: string }[]
  /** Dates on which the usual hours may not hold, such as "2026-12-25". */
  unsure: string[]
}
const WEEK: Day[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]

/** Until when it is open now, null when it is closed, and undefined on a day nobody can be sure of. */
export function openUntil({ zone, hours, unsure }: OpenHours, now: number): string | null | undefined {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]))
  const date = `${p.year}-${p.month}-${p.day}`, time = `${p.hour}:${p.minute}`, day = WEEK[new Date(`${date}T00:00Z`).getUTCDay()]!
  if (unsure.includes(date)) return undefined
  return hours.find((h) => h.days.includes(day) && h.from <= time && time < h.to)?.until ?? null
}

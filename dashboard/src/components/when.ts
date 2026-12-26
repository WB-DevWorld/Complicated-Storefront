/** "5 minutes ago". After a week, the day itself. */
export function ago(at: string, now = Date.now()) {
  const minutes = Math.round((now - Date.parse(at)) / 60_000), say = new Intl.RelativeTimeFormat("en", { numeric: "auto" })
  if (minutes < 1) return "just now"
  if (minutes < 60) return say.format(-minutes, "minute")
  if (minutes < 60 * 24) return say.format(-Math.round(minutes / 60), "hour")
  if (minutes < 60 * 24 * 7) return say.format(-Math.round(minutes / 60 / 24), "day")
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(at))
}
/** The day itself, such as "31 December 2026". Days here are counted in UTC, as in Ghana. */
export const dayOf = (at: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(at))
/** The same with the time. */
export const timeOf = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })

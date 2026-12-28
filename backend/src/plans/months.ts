/** Days as "2028-01-31", always in UTC. */
export const dayOf = (at: Date) => at.toISOString().slice(0, 10)
export const plusDays = (day: string, n: number) => dayOf(new Date(Date.parse(day) + n * 86_400_000))
/** The same day so many months later, or that month's last one: 31 January, 29 February, 31 March. */
export function plusMonths(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number], last = new Date(Date.UTC(y, m + n, 0)).getUTCDate()
  return dayOf(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))))
}
/** The month to pay for in which `day` lies, counted from the first paying day, and how many came before it. Null before that day. */
export function monthAround(from: string, day: string): { nth: number; firstDay: string; until: string } | null {
  if (day < from) return null
  let n = (Number(day.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(day.slice(5, 7)) - Number(from.slice(5, 7))
  if (plusMonths(from, n) > day) n--
  return { nth: n, firstDay: plusMonths(from, n), until: plusMonths(from, n + 1) }
}

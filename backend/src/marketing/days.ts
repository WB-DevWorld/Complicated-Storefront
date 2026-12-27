const DAY = 86_400_000
export const dayOf = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY

/**
 * How much of an amount belongs to the days from `from` until before `before`, when it is spread evenly over its own
 * days. Periods beside each other get parts that add up to the whole amount, to the last unit.
 */
export function shareOf(o: { amount: number; firstDay: string; lastDay: string }, from: string, before: string) {
  const first = dayOf(o.firstDay), days = dayOf(o.lastDay) - first + 1
  const until = (day: number) => Number((BigInt(o.amount) * BigInt(Math.min(days, Math.max(0, day - first)))) / BigInt(days))
  return Math.max(0, until(dayOf(before)) - until(dayOf(from)))
}

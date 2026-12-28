/**
 * Kinds of work. Each has places of its own in a worker, so that a long import never holds up a payment.
 * `payment`: what somebody has paid for. `bulk`: thousands at once that may take the night. `usual`: the rest.
 */
export const LANES = ["payment", "usual", "bulk"] as const
export type Lane = (typeof LANES)[number]

/** How many jobs one worker does at the same time: JOBS_AT_ONCE, 8 unless it says otherwise. Each may hold a connection to the database. */
export function jobsAtOnce(given = process.env.JOBS_AT_ONCE) {
  const n = given ? Number(given) : 8
  if (!Number.isInteger(n) || n < 4 || n > 60) throw new Error("JOBS_AT_ONCE is a whole number from 4 to 60")
  return n
}
/** The places of each lane. They are never lent, so a full lane can't fill another one's. */
export function placesOf(all = jobsAtOnce()): Record<Lane, number> {
  const payment = Math.floor(all / 4), bulk = Math.floor(all / 4)
  return { payment, bulk, usual: all - payment - bulk }
}
/** Of these, one business takes at most half, so that somebody else's job always finds a place soon. */
export const mostForOne = (places: number) => Math.max(1, Math.floor(places / 2))

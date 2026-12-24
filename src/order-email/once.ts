/**
 * Which orders this server has written to a customer about. Only order ids, only in memory, for a
 * day: Medusa repeats a notice within seconds and refuses to sign an old one again. On globalThis
 * because Next.js may bundle this twice.
 */
type Mark = { done: boolean; until: number }
const DAY = 86_400_000
const marks = ((globalThis as { __orderEmails?: Map<string, Mark> }).__orderEmails ??= new Map())

/**
 * Runs `send` for an order that has not had its email. `send` says true when the email went out or
 * may have: then it is never tried again. False means it surely did not, so the next notice may.
 */
export async function once(key: string, send: () => Promise<boolean>, now = Date.now()): Promise<"sent" | "busy" | "failed"> {
  for (const [k, m] of marks) if (m.until <= now) marks.delete(k)
  const had = marks.get(key)
  if (had) return had.done ? "sent" : "busy"
  const mark: Mark = { done: false, until: now + DAY }
  marks.set(key, mark)
  try { mark.done = await send() } finally { if (!mark.done) marks.delete(key) }
  return mark.done ? "sent" : "failed"
}

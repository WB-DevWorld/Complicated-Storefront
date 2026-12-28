import { createHash } from "node:crypto"
import { open, readdir, rm, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"

/**
 * Which orders the shop has written to a customer about, for a day: Medusa repeats a notice within
 * seconds and refuses to sign an old one again. ORDER_EMAIL_MARKS names a folder that both copies of
 * the shop share and that outlives a restart (deploy/render.mjs). A mark is an empty file, named by a
 * fingerprint of the order; "sent" goes in once that is so. Only one can make a file, so two copies
 * can't both send. Without the folder the marks are in memory, and a restart forgets them.
 */
type Answer = "sent" | "busy" | "failed"
type Mark = { done: boolean; until: number }
const DAY = 86_400_000
/** Longer than any sending takes. An unfinished mark older than this is from a copy that stopped in the middle: nobody knows whether the email went out. */
const SENDING = 120_000
const SENT = "sent"
/** On globalThis because Next.js may bundle this twice. */
const marks = ((globalThis as { __orderEmails?: Map<string, Mark> }).__orderEmails ??= new Map())

/**
 * Runs `send` for an order that has not had its email. `send` says true when the email went out or
 * may have: then it is never tried again. False means it surely did not, so the next notice may.
 */
export async function once(key: string, send: () => Promise<boolean>, now = Date.now(), folder = process.env.ORDER_EMAIL_MARKS): Promise<Answer> {
  if (folder) return shared(folder, key, send, now)
  for (const [k, m] of marks) if (m.until <= now) marks.delete(k)
  const had = marks.get(key)
  if (had) return had.done ? "sent" : "busy"
  const mark: Mark = { done: false, until: now + DAY }
  marks.set(key, mark)
  try { mark.done = await send() } finally { if (!mark.done) marks.delete(key) }
  return mark.done ? "sent" : "failed"
}

/** Whether a mark is there, without making one. */
export async function marked(key: string, now = Date.now(), folder = process.env.ORDER_EMAIL_MARKS): Promise<boolean> {
  if (!folder) return (marks.get(key)?.until ?? 0) > now
  const at = await stat(join(folder, createHash("sha256").update(key).digest("hex"))).catch(gone)
  return Boolean(at && now - at.mtimeMs <= DAY)
}

const gone = (error: unknown) => { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; return null }

async function shared(folder: string, key: string, send: () => Promise<boolean>, now: number): Promise<Answer> {
  for (const name of await readdir(folder)) {
    const file = join(folder, name), at = await stat(file).catch(gone)
    if (at && now - at.mtimeMs > DAY) await rm(file, { force: true })
  }
  const file = join(folder, createHash("sha256").update(key).digest("hex"))
  // "wx" fails when the file is there. A folder that can't be written stops the email: better none than two.
  const mine = await open(file, "wx").catch((error: NodeJS.ErrnoException) => { if (error.code !== "EEXIST") throw error; return null })
  if (!mine) {
    const at = await stat(file).catch(gone)
    // It surely failed in this moment, so whoever asks again may try.
    if (!at) return "busy"
    return at.size > 0 || now - at.mtimeMs > SENDING ? "sent" : "busy"
  }
  let done = false
  try {
    // On the disk before the email leaves, so that a machine that goes down can't forget it.
    try { await mine.sync() } finally { await mine.close() }
    done = await send()
  } finally { if (!done) await rm(file, { force: true }) }
  // The email is out: a mark that can't be finished must not say otherwise. Unfinished, it holds all the same.
  if (done) await writeFile(file, SENT).catch(() => {})
  return done ? "sent" : "failed"
}

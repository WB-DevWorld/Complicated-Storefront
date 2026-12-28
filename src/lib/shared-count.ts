import { createHmac } from "node:crypto"
import { atMost } from "./limit"
import { openShared } from "./shared-store"

/**
 * Limits that hold however many copies of the shop run. Every copy counts by itself, always. With LIMITS_URL
 * it also counts in a store that all copies share, and the stricter of the two counts. So a store that is
 * away, slow or empty never closes the shop and never opens the limits wider than one copy's own: each copy
 * goes on with its own count, and joins again when the store is back.
 */
type Shared = ReturnType<typeof openShared>
/** On globalThis, because Next.js bundles the proxy and the pages apart, and one connection is enough. */
const kept = globalThis as { __limits?: { store: Shared | null } }
const mayTell = atMost(60_000)
/** An address is never in the log, only what the store or the connection said. */
const say = (event: string, reason?: string) => { if (mayTell(event, 1)) console[reason ? "error" : "log"](JSON.stringify({ event, reason })) }

/** Connects when the server starts, so that the first visitors are counted together too. */
export function followLimits() { store() }
function store(): Shared | null {
  if (kept.__limits) return kept.__limits.store
  const url = process.env.LIMITS_URL?.trim(), key = process.env.SESSION_SECRET
  let made: Shared | null = null
  if (url && !key) say("limits_store_failed", "SESSION_SECRET is not set")
  // An address that can't be read must not stop the shop. What it says could hold a password, so it isn't repeated.
  else if (url) try { made = openShared(url, (what, reason) => say(what === "ready" ? "limits_shared" : "limits_store_failed", reason)) } catch { say("limits_store_failed", "LIMITS_URL can't be read") }
  kept.__limits = { store: made }
  return made
}
export function forgetStore() { kept.__limits?.store?.close(); kept.__limits = undefined }

/** Neither an internet address nor an email can be read in the store. Another environment in the same store has another key and never meets these. */
const nameOf = (name: string, key: string) => `shop-limit:1:${createHmac("sha256", process.env.SESSION_SECRET!).update(`limit|${name}|${key}`).digest("base64url")}`

/** Like `atMost`, for all copies together. `name` keeps this count apart from every other. */
export function togetherAtMost(name: string, window: number) {
  const own = atMost(window)
  return async (key: string, most: number, now = Date.now()): Promise<boolean> => {
    // Whoever is over in this copy alone is over everywhere, so a flood doesn't reach the store.
    if (!own(key, most, now)) return false
    const shared = store(), at = shared && nameOf(name, key)
    if (!shared || !at) return true
    // Both or neither: a count without its end would stop somebody for ever.
    const said = await shared.ask((c) => c.multi().set(at, 0, { expiration: { type: "PX", value: window }, condition: "NX" }).incr(at).exec())
    const count = Number(said?.[1] ?? 0)
    return !(count > most)
  }
}

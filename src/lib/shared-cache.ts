import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { hostname } from "node:os"
import { join } from "node:path"
import { createClient } from "@redis/client"
import { type Kept, keptSchema } from "@/settings/on-demand"
import { say } from "./published"

/**
 * Where a server that loads one shop at a time keeps the records it has taken (on-demand.ts): in a cache that
 * several servers share (Redis or one that speaks its language, SETTINGS_CACHE_URL), and in files beside
 * SETTINGS_COPY for a restart while the dashboard is away. Both are optional, and neither is ever trusted or
 * waited for: what is slow, broken or somebody else's counts as not there. A record holds only names of keys
 * and locked keys.
 */
const PATIENCE = 200, PAUSE = 5_000, WEEK = 7 * 86_400_000
export type Store = {
  /** From the shared cache alone. */
  shared: (id: string) => Promise<Kept | null>
  /** The last good one from anywhere, however old. For when the dashboard doesn't answer. */
  last: (id: string) => Promise<Kept | null>
  keep: (id: string, kept: Kept) => Promise<void>
  drop: (id: string) => Promise<void>
  /** The list of shops, whose addresses must be known first. */
  readList: () => Promise<unknown>; keepList: (list: unknown) => Promise<void>
}

/** Null for anything that isn't exactly what a server with the same key put there under this name. */
export function unsign(key: string, name: string, text: string | null | undefined): unknown {
  if (!text) return null
  const cut = text.indexOf("."), json = text.slice(cut + 1), given = Buffer.from(text.slice(0, Math.max(0, cut)), "base64url"), right = createHmac("sha256", key).update(`${name}|${json}`).digest()
  if (given.length !== right.length || !timingSafeEqual(given, right)) return null
  try { return JSON.parse(json) as unknown } catch { return null }
}
export const sign = (key: string, name: string, value: unknown) => { const json = JSON.stringify(value); return `${createHmac("sha256", key).update(`${name}|${json}`).digest("base64url")}.${json}` }

type Client = Pick<ReturnType<typeof createClient>, "get" | "set" | "del" | "isReady">
/** Asks the cache, for a fifth of a second at most. After a fault nobody asks it for a while, so no visitor waits for a cache that hangs. When this server itself was busy, an answer that is already here is read first (setImmediate). */
function quickly(client: Client) {
  let away = 0
  return async <T>(work: (c: Client) => Promise<T>): Promise<T | null> => {
    if (Date.now() < away || !client.isReady) return null
    let timer: NodeJS.Timeout | undefined
    try { return await Promise.race([work(client), new Promise<never>((_, no) => { timer = setTimeout(() => setImmediate(() => no(new Error(`no answer in ${PATIENCE} ms`))), PATIENCE) })]) } catch (error) {
      away = Date.now() + PAUSE
      say("settings_cache_failed", { reason: (error as Error).message.slice(0, 200) })
      return null
    } finally { clearTimeout(timer) }
  }
}

export function openStore({ key, cache, copy }: { key: string; cache?: string; copy?: string }): Store & { close: () => void } {
  const client = cache ? createClient({ url: cache, disableOfflineQueue: true, socket: { connectTimeout: 2000, reconnectStrategy: (tries) => Math.min(tries * 500, PAUSE) } }) : null
  // Without a listener, a cache that goes away would end the whole process.
  client?.on("error", (error: Error) => say("settings_cache_away", { reason: (error.message || error.name).slice(0, 200) }))
  void client?.connect().catch(() => { /* said above; it goes on trying */ })
  const ask = client && quickly(client as Client)
  // Another environment in the same cache has another key, and never meets these.
  const name = (id: string) => `shop-record:1:${createHash("sha256").update(`cache|${key}`).digest("hex").slice(0, 12)}:${id}`
  const folder = copy && `${copy}.shops`, path = (id: string) => join(/*turbopackIgnore: true*/ folder!, `${id}.json`)
  const read = (value: unknown) => { const kept = keptSchema.safeParse(value); return kept.success ? kept.data : null }
  async function shared(id: string) { const text = ask && await ask((c) => c.get(name(id))); return read(unsign(key, name(id), text as string | null)) }
  async function write(id: string, value: unknown) {
    if (!folder) return
    try {
      await mkdir(/*turbopackIgnore: true*/ folder, { recursive: true })
      // Written beside the old one first, so a stop halfway leaves a whole one. Several servers may share the folder.
      const mine = `${path(id)}.${hostname()}.${process.pid}.new`; await writeFile(/*turbopackIgnore: true*/ mine, JSON.stringify(value)); await rename(/*turbopackIgnore: true*/ mine, path(id))
    } catch (error) { say("settings_copy_failed", { reason: (error as Error).message }) }
  }
  const readFrom = async (id: string): Promise<unknown> => { try { return folder ? JSON.parse(await readFile(/*turbopackIgnore: true*/ path(id), "utf8")) : null } catch { return null } }
  return {
    shared,
    last: async (id) => await shared(id) ?? read(await readFrom(id)),
    keep: async (id, kept) => { await Promise.all([ask?.((c) => c.set(name(id), sign(key, name(id), kept), { expiration: { type: "PX", value: WEEK } })), write(id, kept)]) },
    drop: async (id) => { await Promise.all([ask?.((c) => c.del(name(id))), folder && rm(/*turbopackIgnore: true*/ path(id), { force: true }).catch(() => {})]) },
    // No shop can have this name.
    readList: async () => unsign(key, name("_list"), (ask && await ask((c) => c.get(name("_list")))) as string | null) ?? await readFrom("_list"),
    keepList: async (list) => { await Promise.all([ask?.((c) => c.set(name("_list"), sign(key, name("_list"), list), { expiration: { type: "PX", value: WEEK } })), write("_list", list)]) },
    close: () => { try { client?.destroy() } catch { /* it never opened */ } },
  }
}

import { createClient } from "@redis/client"

/**
 * A store that several copies of the shop share (Redis or one that speaks its language). Nobody ever waits
 * for it long, and no page needs it: `ask` gives null for a store that is slow, broken or away, and whoever
 * asks goes on with what this copy knows by itself.
 */
const PATIENCE = 200, PAUSE = 5_000
type Client = ReturnType<typeof createClient>
/** What went wrong: a question that failed, or the connection. "ready" when it is there (again). */
export type News = (what: "failed" | "away" | "ready", reason?: string) => void

export function openShared(url: string, tell: News) {
  const client = createClient({ url, disableOfflineQueue: true, commandsQueueMaxLength: 10_000, socket: { connectTimeout: 2000, reconnectStrategy: (tries) => Math.min(tries * 500, PAUSE) } }) as Client
  // Without a listener, a store that goes away would end the whole process.
  client.on("error", (error: Error) => tell("away", (error.message || error.name).slice(0, 200)))
  client.on("ready", () => tell("ready"))
  void client.connect().catch(() => { /* said above; it goes on trying */ })
  let away = 0
  return {
    /** Asks for a fifth of a second at most. After a fault nobody asks for a while, so no visitor waits for a store that hangs. When this server itself was busy, an answer that is already here is read first (setImmediate). */
    ask: async <T>(work: (c: Client) => Promise<T>): Promise<T | null> => {
      if (Date.now() < away || !client.isReady) return null
      let timer: NodeJS.Timeout | undefined
      try { return await Promise.race([work(client), new Promise<never>((_, no) => { timer = setTimeout(() => setImmediate(() => no(new Error(`no answer in ${PATIENCE} ms`))), PATIENCE) })]) } catch (error) {
        away = Date.now() + PAUSE
        tell("failed", (error as Error).message.slice(0, 200))
        return null
      } finally { clearTimeout(timer) }
    },
    close: () => { try { client.destroy() } catch { /* it never opened */ } },
  }
}

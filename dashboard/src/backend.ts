/**
 * The way to our back end (backend/, docs/architecture/BACK-END.md). It knows this server by a key and asks nothing
 * about people: whoever calls it here has checked first that the person may see or do this.
 */
const PATIENCE = 4_000 // less than the shop waits for this server
const said = { wrong: false }

/** The back end didn't answer (0), or not with what was asked for. `words`: why it refuses, for whoever asked. */
export class Away extends Error { constructor(readonly status: number, what: string, readonly words?: string) { super(`the back end answered ${status || "nothing"} to ${what}`) } }
/** For the log: our own words, or only the name of a fault, which could otherwise hold data. */
export const told = (error: unknown) => (error instanceof Away ? error.message : (error as Error).name)

/** Off, so that this dashboard does the work itself, unless both settings are there and right. */
export function backendOf(): { url: string; key: string } | null {
  const { BACKEND_URL: url, BACKEND_KEY: key } = process.env
  if (!url && !key) return null
  if (url && key && key.length >= 32 && URL.canParse(url)) {
    const { protocol, hostname } = new URL(url)
    // The key must not travel readable, except on this computer or between containers, whose names have no dot.
    if (protocol === "https:" || (protocol === "http:" && (/^[a-z0-9-]+$/i.test(hostname) || hostname === "127.0.0.1"))) return { url: url.replace(/\/+$/, ""), key }
  }
  if (!said.wrong) console.error(JSON.stringify({ event: "backend_settings_wrong", reason: "BACKEND_URL or BACKEND_KEY is missing or not usable, so the back end is not used" }))
  said.wrong = true
  return null
}

/** Who asks: a person signed in at AccessLobby, from `whoAsks` in auth.ts and never from what a browser sent. The back end decides by this number what they may do (backend/src/platform/who.ts). */
export type Who = { id: string; provenAt: Date | null; second: "yes" | "no" | "unknown" }
const named = (who: Who) => ({ "x-person": who.id, "x-person-second": who.second, ...(who.provenAt ? { "x-person-proven-at": who.provenAt.toISOString() } : {}) })

export async function askBackend<T>(what: string, body: object, patience = PATIENCE, who?: Who): Promise<T> {
  const to = backendOf()
  if (!to) throw new Away(0, what)
  let status = 0, words: string | undefined
  try {
    const answer = await fetch(`${to.url}/${what}`, { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(patience), headers: { ...(who ? named(who) : {}), authorization: `Bearer ${to.key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
    status = answer.status
    if (status === 204) return undefined as T
    const said: unknown = await answer.json()
    if (answer.ok) return said as T
    // Only a refusal meant for people. NestJS's own answers name the status too.
    if (status < 500 && said && typeof said === "object" && !("statusCode" in said) && "error" in said && typeof said.error === "string") words = said.error
  } catch { throw new Away(status, what) }
  throw new Away(status, what, words)
}

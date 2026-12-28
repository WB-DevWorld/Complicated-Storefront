import type { Storefront } from "@/lib/config"
import type { HandedMail } from "@/settings/order-email"
import type { Letter } from "./post"

/** With Medusa's order before it, still less than the ten seconds Medusa waits for our answer. */
const PATIENCE = 5_000
/** Whether the back end sends this shop's order emails. Then this server never does, also when the back end is away: two emails could go out. */
export const handsOver = (shop: Storefront) => (process.env.ORDER_EMAILS_BY_BACKEND ?? "").split(",").map((x) => x.trim()).includes(shop.id)

class NotKept extends Error { constructor(words: string, readonly surely = false) { super(words) } }
/** Somebody said no. Without a clear answer the back end may have it all the same. */
export const surelyNotKept = (error: unknown) => error instanceof NotKept && error.surely

/** Gives the email to the back end, through the dashboard. Done only when it said that it keeps it. The same `key` may come again: it is kept and sent once. `since`: when it was due, because one that is too old never goes out. */
export async function handOver(shop: Storefront, key: string, address: string, letter: Letter & { html: string }, since: number) {
  const { SETTINGS_URL: url, SETTINGS_KEY: pass } = process.env
  if (!url || !pass) throw new NotKept("SETTINGS_URL or SETTINGS_KEY is missing, so the back end can't be asked", true)
  const mail: HandedMail = { key, shop: shop.id, address, since: new Date(since).toISOString(), ...letter }
  let status = 0, said: { kept?: unknown; error?: unknown } | null = null
  try {
    const answer = await fetch(new URL("/mails", url), { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), headers: { authorization: `Bearer ${pass}`, "content-type": "application/json" }, body: JSON.stringify(mail) })
    status = answer.status; said = await answer.json()
  } catch { /* said below */ }
  if (status === 200 && said?.kept === true) return
  throw new NotKept(`Not handed over: ${status || "no answer"}${typeof said?.error === "string" ? `, ${said.error}` : ""}`, status >= 400 && status < 500)
}

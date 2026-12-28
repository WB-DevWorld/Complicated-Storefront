import { APIError, type Endpoint } from "payload"
import { refuse } from "./access"
import { Away, askBackend, told, type Who } from "./backend"
import { atOf, businessesOn, type Now, personNow } from "./businesses"
import { type Account, type Bank, moneyThere } from "./opening"
import { PRIVATE } from "./orders"
import { NotReached } from "./part"
import { sent } from "./together"

/**
 * Where the money of a seller goes who sells in somebody else's store (docs/architecture/RECEIVING-ACCOUNTS.md). The
 * back end keeps it and decides who may; this server only says who asks. A store's own account stands under Money and
 * plan. Off until BACKEND_PARTS names both `registry` and `receiving`.
 */
export const accountsOn = () => businessesOn() && (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("receiving")

type Chosen = { account: string; countsFrom: string; askedBy: string; counts: boolean }
type Kept = { /** Where the store's business is. */ country: string; /** The store sells here itself. */ own: boolean; business: string; accounts: Account[]; choices: Chosen[]; history: { who: string; what: string; at: string }[] }
export type Receives = Kept & { now: Account | null; next: { account: Account | null; from: string } | null; /** Of an account that can be used here. Null: nobody can be paid out there yet. */ currency: string | null }

async function ask<T>(what: string, body: object, { who }: Now, patience?: number): Promise<T> {
  try { return await askBackend<T>(`receiving/${what}`, body, patience, who) } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "receiving_away", reason: told(error) }))
    throw new NotReached("The accounts can't be reached right now. Try again in a few minutes, and look first whether your last change is there.")
  }
}
export async function receivesAt(person: Now, place: string): Promise<Receives> {
  const x = await ask<Kept>("list", { place }, person), of = (c?: Chosen) => x.accounts.find((a) => a.id === c?.account) ?? null, next = x.choices.find((c) => !c.counts)
  return { ...x, now: of(x.choices.find((c) => c.counts)), next: next ? { account: of(next), from: next.countsFrom } : null, currency: moneyThere(x.country) }
}
/** Empty when the payment service doesn't answer: the rest of the page still helps. */
export const banksFor = (person: Now, currency: string) => ask<{ banks: Bank[] }>("banks", { currency }, person, 10_000).then((x) => x.banks, () => [])

/** A little less than the back end counts (platform/who.ts), so that nobody types a number in vain. */
const FRESH = 13 * 60_000
/** Whether this person has just entered their password. Only what the page shows rests on it; the back end decides. */
export const justProven = (who: Who | null | undefined) => Boolean(who?.provenAt && Date.now() - who.provenAt.getTime() < FRESH)
/** The one who owns the platform, and may allow or stop any account. */
export const ownsPlatform = (person: Now) => person.who.id === process.env.OWNER_PERSON_ID?.toLowerCase()

const known = (x: unknown): string => (typeof x === "string" && x.length <= 300 ? x : refuse("Choose from the list", 400))
/** All that the page can press. The account's number passes through here and is written nowhere. */
export const receivingEndpoint: Endpoint = { path: "/receiving/:id", method: "post", handler: async (req) => {
  const x = await sent(req), at = atOf(req.routeParams?.id), { state, person } = await personNow(req.headers), done = (body: object = { done: true }) => Response.json(body, { headers: PRIVATE })
  if (!accountsOn() || !at || !("place" in at)) return refuse("There is nothing here.", 404)
  if (state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (!person) return refuse("Sign in first", 401)
  const place = at.place!, number = () => ({ place, currency: known(x.currency), bank: known(x.bank), account: known(x.account) })
  // Taking back is always the safe side, so nothing stands before it.
  if (x.do === "take-back") { await ask("take-back", { place }, person); return done() }
  const { own, business, choices } = await receivesAt(person, place)
  if (own) return refuse("The store sells here itself. Its account stands under Money and plan.", 409)
  switch (x.do) {
    case "name": return done(await ask<object>("look", number(), person, 15_000))
    case "add": {
      const a = await ask<Account>("add", { ...number(), nameThere: known(x.nameThere) }, person, 15_000)
      // Somebody who has none yet means this one.
      if (!choices.length) await ask("choose", { place, account: a.id }, person)
      return done()
    }
    case "choose": await ask("choose", { place, account: known(x.account) }, person); return done()
    case "allow": case "stop": await ask("status", { business, account: known(x.account), status: x.do === "allow" ? "usable" : "stopped" }, person); return done()
    default: return refuse("Nothing we know was asked", 400)
  }
} }

import { createPrivateKey, randomUUID, sign } from "node:crypto"
import { secret, type Storefront } from "@/lib/config"
import { cartToCustomer, customerOrders, customerSignIn, makeCustomer, NoAnswer, type PastOrder, Refused, setEmail } from "@/lib/medusa"
import type { Person } from "./kit/index.mjs"
import { session } from "./session"

/**
 * The signed-in person as a customer of Medusa. The shop signs a short note with its own key
 * ("this AccessLobby person is signed in with me"), and Medusa answers with a token for that
 * customer. People are matched by their AccessLobby ID, never by email.
 */
/** The key as a PEM, or on one line for a server's settings page: the same key in base64, without the PEM's first and last line. */
const privateKey = (text: string) => text.includes("BEGIN") ? createPrivateKey(text) : createPrivateKey({ key: Buffer.from(text.trim(), "base64"), format: "der", type: "pkcs8" })
const part = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url")
export function note(shop: Storefront, personId: string, keyText: string, now = Date.now()) {
  const at = Math.floor(now / 1000)
  const text = `${part({ alg: "ES256", kid: shop.id, typ: "JWT" })}.${part({ iss: shop.id, aud: "medusa-customer", sub: personId, iat: at, exp: at + 60, jti: randomUUID() })}`
  return `${text}.${sign("sha256", Buffer.from(text), { key: privateKey(keyText), dsaEncoding: "ieee-p1363" }).toString("base64url")}`
}
const claims = (token: string) => JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as { actor_id?: string; exp?: number }

/** Why a signed-in person has no customer record yet. */
export class NoCustomer extends Error {
  constructor(readonly reason: "email" | "taken") { super(`No customer: ${reason}`) }
}
export const hasCustomers = (shop: Storefront) => Boolean(shop.signIn && shop.medusa.customerKeyEnv)

const kept = new Map<string, { token: string; until: number }>()
async function tokenFor(shop: Storefront, person: Person, known = false) {
  const key = `${shop.id}|${person.id}`, had = kept.get(key)
  if (had && had.until > Date.now()) return had.token
  const ask = () => customerSignIn(shop, note(shop, person.id, secret(shop.medusa.customerKeyEnv!, shop)))
  let token = await ask()
  if (!claims(token).actor_id) {
    if (known) return null
    // An address nobody proved could be somebody else's.
    if (!person.email || !person.emailVerified) throw new NoCustomer("email")
    const [first_name, ...rest] = (person.name ?? "").trim().split(/\s+/)
    let refused: Refused | undefined
    try {
      await makeCustomer(shop, token, { email: person.email, ...(first_name ? { first_name } : {}), ...(rest.length ? { last_name: rest.join(" ") } : {}) })
    } catch (error) {
      if (!(error instanceof Refused)) throw error
      refused = error // Two pages may have asked at once. The next answer tells.
    }
    token = await ask()
    if (!claims(token).actor_id) {
      // Only 422 means that the email has an account. Anything else is a fault, and must not be told as that.
      if (refused?.status === 422) throw new NoCustomer("taken")
      console.error(JSON.stringify({ event: "customer_not_made", storefront: shop.id, status: refused?.status, type: refused?.type }))
      throw refused ?? new Error("Medusa made a customer, but its token doesn't name one")
    }
  }
  const ends = (claims(token).exp ?? 0) * 1000
  if (kept.size >= 5000) kept.delete(kept.keys().next().value!)
  kept.set(key, { token, until: Math.min(ends - 60_000, Date.now() + 10 * 60_000) })
  return token
}

/** Runs one request as this customer. A token that Medusa no longer takes is replaced once. */
export const asCustomer = async <T>(shop: Storefront, person: Person, work: (token: string) => Promise<T>): Promise<T> =>
  withToken(shop, person, () => tokenFor(shop, person), (token) => work(token!))
/** The same for somebody who has a customer record already. Looking around never makes one: then the token is null. */
export const asKnownCustomer = async <T>(shop: Storefront, person: Person, work: (token: string | null) => Promise<T>): Promise<T> =>
  withToken(shop, person, () => tokenFor(shop, person, true), work)
async function withToken<T>(shop: Storefront, person: Person, token: () => Promise<string | null>, work: (token: string | null) => Promise<T>) {
  try {
    return await work(await token())
  } catch (error) {
    if (!(error instanceof Refused) || error.status !== 401 || !kept.delete(`${shop.id}|${person.id}`)) throw error
    return work(await token())
  }
}

/** Medusa's own ID of this customer, for a system that has to find the same customer there. */
export const customerId = (shop: Storefront, person: Person) => asCustomer(shop, person, async (token) => claims(token).actor_id!)

const ours = (shop: Storefront) => (o: PastOrder) => o.metadata?.storefront === shop.id
/** One customer can order in several shops of the platform. Each shop shows its own orders only. */
export const ordersOf = (shop: Storefront, person: Person, page: number, size: number) => asCustomer(shop, person, async (token) => {
  const found: PastOrder[] = [], need = page * size + 1
  for (let offset = 0; found.length < need; offset += 100) {
    const { orders, count } = await customerOrders(shop, token, { limit: 100, offset })
    found.push(...orders.filter(ours(shop)))
    if (!orders.length || offset + orders.length >= count) break
  }
  return { orders: found.slice((page - 1) * size, page * size), more: found.length >= need }
})
/** Asked from this customer's own orders, so another person's order number finds nothing. */
export const orderOf = (shop: Storefront, person: Person, id: string) => asCustomer(shop, person, async (token) =>
  (await customerOrders(shop, token, { id, limit: 1, offset: 0 })).orders.filter(ours(shop))[0] ?? null)

/**
 * Puts a signed-in customer on the basket, so the order shows in their account. Call it before the
 * address is saved: Medusa puts the account's email on the basket, and the one typed at checkout
 * must win. A basket that already has a typed email gives it here. Guests are left alone, and a
 * failure never stops an order.
 */
export async function attachCustomer(shop: Storefront, cartId: string, typed?: string | null) {
  if (!hasCustomers(shop)) return
  try {
    const s = await session(shop)
    if (s.state !== "active") return
    await asCustomer(shop, s.person, (token) => cartToCustomer(shop, token, cartId))
    if (typed) await setEmail(shop, cartId, typed)
  } catch (error) {
    if (!(error instanceof NoAnswer || error instanceof Refused || error instanceof NoCustomer)) throw error
    console.error(JSON.stringify({ event: "customer_not_on_basket", storefront: shop.id, reason: error instanceof NoCustomer ? error.reason : error.name }))
  }
}

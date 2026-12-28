import { createPrivateKey, randomUUID, sign } from "node:crypto"
import { secret, type Storefront } from "@/lib/config"
import { cartToCustomer, customerName, customerOrders, type CustomerPlace, customerPlace, customerSignIn, makeCustomer, NoAnswer, noteCustomerPlace, type PastOrder, Refused, renameCustomer, savedAddresses, setEmail } from "@/lib/medusa"
import { nameParts } from "@/lib/person"
import type { Person } from "./kit/index.mjs"
import { session, signedInHere } from "./session"

/**
 * The signed-in person as a customer of Medusa. The shop signs a short note with its own key
 * ("this AccessLobby person is signed in with me"), and Medusa answers with a token for that
 * customer. People are matched by their AccessLobby ID, never by email.
 */
/** The key as a PEM, or on one line for a server's settings page: the same key in base64, without the PEM's first and last line. */
const privateKey = (text: string) => text.includes("BEGIN") ? createPrivateKey(text) : createPrivateKey({ key: Buffer.from(text.trim(), "base64"), format: "der", type: "pkcs8" })
const part = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url")
/** What the shop says, signed and good for one minute. `aud` is what it is for: Medusa takes no kind in another's place. */
function signed(shop: Storefront, keyText: string, aud: string, body: object, now = Date.now()) {
  const at = Math.floor(now / 1000)
  const text = `${part({ alg: "ES256", kid: shop.id, typ: "JWT" })}.${part({ iss: shop.id, aud, iat: at, exp: at + 60, jti: randomUUID(), ...body })}`
  return `${text}.${sign("sha256", Buffer.from(text), { key: privateKey(keyText), dsaEncoding: "ieee-p1363" }).toString("base64url")}`
}
/** With `take`, the note asks for one order instead of a sign-in. */
export const note = (shop: Storefront, personId: string, keyText: string, now = Date.now(), take?: { order: string; email?: string }) =>
  signed(shop, keyText, take ? "medusa-order-claim" : "medusa-customer", { sub: personId, ...take }, now)
/** For a guest's order by its number and phone (find-order.ts). It names nobody. */
export const findNote = (shop: Storefront, keyText: string) => signed(shop, keyText, "medusa-order-lookup", {})
const claims = (token: string) => JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as { actor_id?: string; exp?: number }

/** Why a signed-in person has no customer record here, or can't use it. The last three only in a shop with rules for customers of other shops (src/settings/access.ts). */
export class NoCustomer extends Error {
  constructor(readonly reason: "email" | "taken" | Stranger) { super(`No customer: ${reason}`) }
}
/** `join`: may become a customer after agreeing. `closed`: not with a sign-in from another shop. `own`: this shop takes nobody's word from another shop. */
export type Stranger = "join" | "closed" | "own"
export const hasCustomers = (shop: Storefront) => Boolean(shop.signIn && shop.medusa.customerKeyEnv)

type How = CustomerPlace["how"]
type Held = { token: string; until: number; how?: How; /** What the person was called when Medusa last heard it. */ name?: string }
/** On globalThis, because Next.js may bundle the pages and the forms' addresses apart, and leaving a shop must count for both. */
const kept = ((globalThis as { __customers?: Map<string, Held> }).__customers ??= new Map())
const keyOf = (shop: Storefront, person: Person) => `${shop.id}|${person.id}`

/**
 * This person's place in a shop that has rules. The identity is the same in every shop; being a
 * customer is not. Nobody becomes one by looking around, or without agreeing: either they signed in
 * at this shop itself, or they pressed the button on the shop's own page (`agreed`).
 */
async function placeHere(shop: Storefront, person: Person, token: string, agreed: boolean): Promise<{ how: How; note?: true } | Stranger> {
  const rules = shop.access!, direct = await signedInHere(shop, person.id)
  const noted = claims(token).actor_id ? await customerPlace(shop, token) : null
  // Whoever ordered here before the shop had rules was its customer already.
  const how = noted ? (noted.left ? undefined : noted.how) : claims(token).actor_id && (await orderedHere(shop, token)) ? "direct" as const : undefined
  if (how === "direct") return { how, ...(noted ? {} : { note: true as const }) }
  if (direct) return { how: "direct", note: true }
  if (!rules.sharedSignIn) return "own"
  if (how) return { how }
  if (!rules.visitors.join) return "closed"
  return agreed ? { how: "shared", note: true } : "join"
}
async function orderedHere(shop: Storefront, token: string) {
  for (let offset = 0; ; offset += 100) {
    const { orders, count } = await customerOrders(shop, token, { limit: 100, offset })
    if (orders.some(ours(shop))) return true
    if (!orders.length || offset + orders.length >= count) return false
  }
}

async function hold(shop: Storefront, person: Person, known = false, agreed = false): Promise<Held | null> {
  const key = keyOf(shop, person), had = kept.get(key), rules = shop.access
  // A customer who came along from another shop is looked at again when the shop closed that way, or when they signed in here since.
  if (had && had.until > Date.now() && (!rules || had.how === "direct" || (had.how === "shared" && rules.sharedSignIn && !(await signedInHere(shop, person.id))))) {
    if (had.name !== nameOf(person)) { had.name = nameOf(person); await keepName(shop, person, had.token) }
    return had
  }
  const ask = () => customerSignIn(shop, note(shop, person.id, secret(shop.medusa.customerKeyEnv!, shop)))
  let token = await ask()
  const place = rules ? await placeHere(shop, person, token, agreed) : undefined
  if (typeof place === "string") { if (known) return null; throw new NoCustomer(place) }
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
  } else await keepName(shop, person, token)
  if (place?.note) {
    await noteCustomerPlace(shop, token, { how: place.how, joined: new Date().toISOString() })
    console.log(JSON.stringify({ event: "customer_joined", storefront: shop.id, how: place.how }))
  }
  const ends = (claims(token).exp ?? 0) * 1000
  if (kept.size >= 5000) kept.delete(kept.keys().next().value!)
  // With rules only for a minute, so that leaving the shop counts soon on every server.
  const held = { token, until: Math.min(ends - 60_000, Date.now() + (rules ? 1 : 10) * 60_000), how: place?.how, name: nameOf(person) }
  kept.set(key, held)
  return held
}

const nameOf = (person: Person) => (person.name ?? "").trim().replace(/\s+/g, " ")
/** People change their name at AccessLobby, and the seller reads it in Medusa. Failing at it never stops anything. */
async function keepName(shop: Storefront, person: Person, token: string) {
  const name = nameOf(person)
  if (!name) return
  try {
    if ((await customerName(shop, token)) !== name) await renameCustomer(shop, token, nameParts(name))
  } catch (error) {
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    console.error(JSON.stringify({ event: "customer_name_not_kept", storefront: shop.id, reason: error.name }))
  }
}

/** Runs one request as this customer. A token that Medusa no longer takes is replaced once. */
export const asCustomer = async <T>(shop: Storefront, person: Person, work: (token: string) => Promise<T>): Promise<T> =>
  withToken(shop, person, async () => (await hold(shop, person))!.token, (token) => work(token!))
/** The same for somebody who has a customer record already. Looking around never makes one: then the token is null. */
export const asKnownCustomer = async <T>(shop: Storefront, person: Person, work: (token: string | null) => Promise<T>): Promise<T> =>
  withToken(shop, person, async () => (await hold(shop, person, true))?.token ?? null, work)
async function withToken<T>(shop: Storefront, person: Person, token: () => Promise<string | null>, work: (token: string | null) => Promise<T>) {
  try {
    return await work(await token())
  } catch (error) {
    if (!(error instanceof Refused) || error.status !== 401 || !kept.delete(keyOf(shop, person))) throw error
    return work(await token())
  }
}

/** Why this person is not a customer of the shop, or null when they are one or may become one without a question. */
export async function strangerTo(shop: Storefront, person: Person): Promise<Stranger | null> {
  if (!shop.access || !hasCustomers(shop)) return null
  const had = kept.get(keyOf(shop, person))
  if (had?.how && had.until > Date.now() && (had.how === "direct" || shop.access.sharedSignIn)) return null
  const place = await placeHere(shop, person, await customerSignIn(shop, note(shop, person.id, secret(shop.medusa.customerKeyEnv!, shop))), false)
  return typeof place === "string" ? place : null
}
/** The person pressed "Use this account here". The shop's rules are asked again. */
export const join = async (shop: Storefront, person: Person) => void (await hold(shop, person, false, true))
/** The person stops being a customer here. Orders stay, because the seller must keep them. Coming back needs a new yes. */
export async function leave(shop: Storefront, person: Person) {
  await asKnownCustomer(shop, person, async (token) => {
    const was = token && (await customerPlace(shop, token)), now = new Date().toISOString()
    if (token) await noteCustomerPlace(shop, token, { how: was ? was.how : "direct", joined: was ? was.joined : now, left: now })
  })
  kept.delete(keyOf(shop, person))
  console.log(JSON.stringify({ event: "customer_left", storefront: shop.id }))
}
/** Whether the shop lets this person do something. Only somebody who came along from another shop can be stopped, until they sign in here. */
export async function mayDo(shop: Storefront, person: Person, what: "buy" | "review" | "trade") {
  if (!shop.access || shop.access.visitors[what] || (await signedInHere(shop, person.id))) return true
  if (!hasCustomers(shop)) return false
  return (await hold(shop, person, true))?.how === "direct"
}

/** Medusa's own ID of this customer, for a system that has to find the same customer there. */
export const customerId = (shop: Storefront, person: Person) => asCustomer(shop, person, async (token) => claims(token).actor_id!)

const ours = (shop: Storefront) => (o: PastOrder) => o.metadata?.storefront === shop.id
/** One customer can order in several shops of the platform. Each shop shows its own orders only. */
export const ordersOf = (shop: Storefront, person: Person, page: number, size: number) => asCustomer(shop, person, (token) => ordersWith(shop, token, page, size))
async function ordersWith(shop: Storefront, token: string, page: number, size: number) {
  const found: PastOrder[] = [], need = page * size + 1
  for (let offset = 0; found.length < need; offset += 100) {
    const { orders, count } = await customerOrders(shop, token, { limit: 100, offset })
    found.push(...orders.filter(ours(shop)))
    if (!orders.length || offset + orders.length >= count) break
  }
  return { orders: found.slice((page - 1) * size, page * size), more: found.length >= need }
}
/** What the first page of the account shows. Looking at it makes nobody a customer: then all of it is empty. */
export const glanceOf = (shop: Storefront, person: Person, most: number) => asKnownCustomer(shop, person, async (token) => {
  if (!token) return { orders: [], more: false, addresses: [], place: null }
  const [{ orders, more }, addresses, place] = await Promise.all([ordersWith(shop, token, 1, most), savedAddresses(shop, token), shop.access ? customerPlace(shop, token) : null])
  return { orders, more, addresses, place }
})
/** Asked from this customer's own orders, so another person's order number finds nothing. */
export const orderOf = (shop: Storefront, person: Person, id: string) => asCustomer(shop, person, async (token) =>
  (await customerOrders(shop, token, { id, limit: 1, offset: 0 })).orders.filter(ours(shop))[0] ?? null)

/** Whether an order is in this person's account. Asking makes nobody a customer. */
export const hasOrder = (shop: Storefront, person: Person, id: string) => asKnownCustomer(shop, person, async (token) =>
  Boolean(token && (await customerOrders(shop, token, { id, limit: 1, offset: 0 })).orders.length))
/** The shop's word that this person may have this order (keep-order.tsx). They become a customer first, because Medusa gives it to nobody else. */
export const orderNote = (shop: Storefront, person: Person, id: string, email: string | undefined) => asCustomer(shop, person, async () =>
  note(shop, person.id, secret(shop.medusa.customerKeyEnv!, shop), Date.now(), { order: id, ...(email ? { email } : {}) }))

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
    // Somebody who never agreed to be a customer here orders as a guest. That is no fault.
    if (error instanceof NoCustomer && ["join", "closed", "own"].includes(error.reason)) return
    console.error(JSON.stringify({ event: "customer_not_on_basket", storefront: shop.id, reason: error instanceof NoCustomer ? error.reason : error.name }))
  }
}

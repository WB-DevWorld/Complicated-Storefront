import type { place } from "@/lib/page"
import { type Address, NoAnswer, Refused, type SavedAddress, saveAddress, savedAddresses } from "@/lib/medusa"
import { asCustomer, hasCustomers, NoCustomer, strangerTo } from "./customer"
import { session, signInPath } from "./session"

type Where = ReturnType<typeof place>
const FIELDS = ["phone", "address_1", "address_2", "city", "province", "postal_code"] as const
/** The name as a whole: earlier forms put the middle of it in the other box (src/lib/person.ts). */
const nameOf = (a: Partial<SavedAddress>) => `${a.first_name ?? ""} ${a.last_name ?? ""}`.trim().replace(/\s+/g, " ")
const same = (a: Partial<SavedAddress>, b: Address) => a.country_code === b.country_code && nameOf(a) === nameOf(b) && FIELDS.every((f) => (a[f] ?? "").trim() === b[f].trim())
/** What an account adds to checkout must never stop an order, so a failure only leaves it out. */
const optional = async <T,>(shop: Where["shop"], what: string, work: () => Promise<T>): Promise<T | undefined> => {
  try { return await work() } catch (error) {
    if (!(error instanceof NoAnswer || error instanceof Refused || error instanceof NoCustomer)) throw error
    console.error(JSON.stringify({ event: "account_left_out_of_checkout", storefront: shop.id, what, reason: error.name }))
  }
}

/** Nobody is signed in, and somebody could be. When AccessLobby can't be asked, checkout says nothing about it. */
export const canSignIn = async (w: Where) => Boolean(w.shop.signIn) && (await session(w.shop)).state === "signed-out"

/** What checkout knows about the person: nothing for a guest, or their email and this country's saved addresses. */
export async function checkoutPerson(w: Where) {
  const { shop, country } = w
  const s = await session(shop)
  if (s.state !== "active") return { canSignIn: await canSignIn(w), canSave: false, email: undefined, saved: [] }
  // Signed in elsewhere and not a customer here: they order as a guest, and nothing of theirs is filled in.
  const stranger = shop.access ? await optional(shop, "the customer's place", () => strangerTo(shop, s.person)) : null
  if (stranger !== null) return { canSignIn: false, canSave: false, email: undefined, saved: [], stranger: stranger === "join" }
  const all = hasCustomers(shop) ? await optional(shop, "saved addresses", () => asCustomer(shop, s.person, (token) => savedAddresses(shop, token))) : undefined
  return { canSignIn: false, canSave: Boolean(all), email: s.person.email ?? undefined, saved: (all ?? []).filter((a) => a.country_code === country) }
}

/** Keeps the address of this order in the account, once. */
export async function keepAddress(w: Where, address: Address) {
  const s = await session(w.shop)
  if (s.state !== "active" || !hasCustomers(w.shop)) return
  await optional(w.shop, "keeping the address", () => asCustomer(w.shop, s.person, async (token) => {
    if (!(await savedAddresses(w.shop, token)).some((a) => same(a, address))) await saveAddress(w.shop, token, address)
  }))
}

/** For somebody who is signed in and could become a customer here. They can go on without it too. */
export const JoinAtCheckout = ({ w }: { w: Where }) => <p className="panel">{w.t.checkoutJoin} <a href={`${w.path}/account`}>{w.t.yourAccount}</a></p>
/** For a guest, who can always go on without an account. After an earlier shop, the sign-in page comes first: it says that the old password won't work. */
export const SignInAtCheckout = ({ w, path }: { w: Where; path: string }) =>
  <p className="panel">{w.t.checkoutSignIn} <a href={w.shop.earlierShop ? `${w.path}/account/sign-in?${new URLSearchParams({ returnTo: path })}` : signInPath(w, path)}>{w.t.signIn}</a></p>

import { cookies } from "next/headers"
import { secret, type Storefront } from "@/lib/config"
import { atMost } from "@/lib/limit"
import { findOrder, NoAnswer, placedOrder, Refused } from "@/lib/medusa"
import { orderLink, stillOpen } from "@/lib/order-link"
import { goTo, type place } from "@/lib/page"
import { lock, unlock } from "@/lib/typed"
import { findNote } from "./customer"

type Where = ReturnType<typeof place>

/**
 * A guest who lost the link to an order finds it again, by its number and the phone number given at
 * the checkout. Medusa compares them and counts wrong tries; only this server may ask it, with a
 * signed note. The customer gets the order's private link, which hides the address and the phone number.
 */
export function findsOrders(shop: Storefront) {
  if (!shop.findOrders || shop.preview || !shop.medusa.customerKeyEnv) return false
  try { return Boolean(secret(shop.medusa.customerKeyEnv, shop)) } catch { return false }
}

const HOUR = 3_600_000
/**
 * Wrong tries of one internet address in an hour, in each copy of the shop. Medusa stops everybody
 * after 100 for the whole shop, so one visitor must not use them up. Finding an order costs nothing,
 * because many phones share one address.
 */
const tries = atMost(HOUR), TRIES = 10

type Typed = { number: string; phone: string }
const scope = (shop: Storefront) => Buffer.from(`${shop.id}|find-order`), cookieOf = (shop: Storefront) => `sf_${shop.id}_find`
/** What was typed before a mistake, from the visitor's own browser. */
export const findTyped = async (shop: Storefront) => unlock<Typed>(scope(shop), (await cookies()).get(cookieOf(shop))?.value)
async function keepTyped(shop: Storefront, typed?: Typed) {
  const jar = await cookies(), path = shop.publicPath || "/"
  if (typed) jar.set(cookieOf(shop), lock(scope(shop), typed), { httpOnly: true, sameSite: "lax", secure: shop.publicOrigin.startsWith("https:"), path, maxAge: 600 })
  else if (jar.has(cookieOf(shop))) jar.set(cookieOf(shop), "", { path, maxAge: 0 })
}

/** What the button does. A wrong number, a wrong phone, another shop's order and one that is too old all read the same. */
export async function takeFind(w: Where, form: FormData, visitor: string | null): Promise<Response> {
  const { shop, url } = w, number = String(form.get("number") ?? "").trim().slice(0, 40), phone = String(form.get("phone") ?? "").trim().slice(0, 40)
  const back = async (code: string) => { await keepTyped(shop, { number, phone }); return goTo(`${url}/order/find?error=${code}`) }
  const id = number.replace(/^#\s*/, "")
  if (!/^[1-9]\d{0,8}$/.test(id) || !/^\+?[\d\s().-]{7,}$/.test(phone) || phone.replace(/\D/g, "").length < 7) return back("find_details")
  const who = `${shop.id}|${visitor}`
  // Counted before asking, so that many tries at once are all counted.
  if (visitor && !tries(who, TRIES)) return back("find_enough")
  try {
    const { order_id } = await findOrder(shop, findNote(shop, secret(shop.medusa.customerKeyEnv!, shop)), Number(id), phone)
    if (visitor) tries.undo(who)
    // Two shops can share a sales channel, and Medusa then finds the orders of both.
    const o = await placedOrder(shop, order_id), of = o?.metadata?.storefront
    if (!o || !stillOpen(o.created_at) || (of && of !== shop.id)) return back("find_none")
    await keepTyped(shop)
    console.log(JSON.stringify({ event: "order_found", storefront: shop.id }))
    return goTo(orderLink(url, shop, order_id))
  } catch (error) {
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    if (error instanceof Refused && error.status === 404) return back("find_none")
    if (error instanceof Refused && error.status === 429) return back("find_enough")
    if (visitor) tries.undo(who)
    // Never what was typed.
    console.error(JSON.stringify({ event: "order_find_failed", storefront: shop.id, status: error instanceof Refused ? error.status : undefined }))
    return back("find_later")
  }
}

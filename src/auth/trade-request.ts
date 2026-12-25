import { randomUUID } from "node:crypto"
import { z } from "zod"
import { secret, type Storefront } from "@/lib/config"
import { NoAnswer } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { customerId, hasCustomers, mayDo, NoCustomer } from "./customer"
import type { Person } from "./kit/index.mjs"

/**
 * A business's request for trade prices. The sales team reads it in ERPNext and decides there; the
 * shop only passes it on, through the Bridge. It decides nothing, and it keeps the answers only
 * while a request could not be sent.
 */
export const tradeForm = ({ shop, country }: Pick<ReturnType<typeof place>, "shop" | "country">) =>
  hasCustomers(shop) && shop.signals.business && shop.checkoutCountries.includes(country) ? shop.tradeRequests : undefined

/** The Bridge's own limits (its trade_requests.py). */
const SHORT = 140, LONG = 2000
const line = z.string().trim().min(1).max(SHORT), long = z.string().trim().min(1).max(LONG)
export const tradeDetails = z.object({
  request_id: z.uuid(),
  business_name: line, contact_name: line, phone: line.regex(/^[+\d][\d\s().-]{6,24}$/), town: line, region: line,
  tin: line, registration_number: z.string().trim().max(SHORT), what_the_business_does: long, what_and_how_much: long,
})
export type TradeDetails = z.infer<typeof tradeDetails>

/**
 * What somebody typed in a request that did not go through, so they need not type it again. In
 * memory for a short while, for that person only, and gone once it is sent. The request keeps its
 * number, so trying again after a lost answer makes no second one. On globalThis because Next.js
 * may bundle the page and the form's address apart.
 */
const KEEP = 15 * 60_000, MOST = 500
const drafts = ((globalThis as { __tradeDrafts?: Map<string, { typed: Record<string, string>; until: number }> }).__tradeDrafts ??= new Map())
const whose = (shop: Storefront, person: Person) => `${shop.id}|${person.id}`
export function draftOf(shop: Storefront, person: Person): Record<string, string> {
  const had = drafts.get(whose(shop, person))
  return had && had.until > Date.now() ? had.typed : { request_id: randomUUID(), contact_name: person.name ?? "" }
}
export function keepDraft(shop: Storefront, person: Person, form: FormData) {
  for (const [k, d] of drafts) if (d.until <= Date.now() || drafts.size >= MOST) drafts.delete(k)
  // Only the form's own fields, cut short, so nobody can fill the server's memory.
  const typed = Object.fromEntries(Object.keys(tradeDetails.shape).map((k) => [k, String(form.get(k) ?? "").slice(0, LONG)]))
  if (!z.uuid().safeParse(typed.request_id).success) typed.request_id = randomUUID()
  drafts.set(whose(shop, person), { typed, until: Date.now() + KEEP })
}
export const dropDraft = (shop: Storefront, person: Person) => drafts.delete(whose(shop, person))

/** The address of the signed-in account, only once its owner has confirmed it. */
export function provenEmail(person: Person) {
  if (!person.email || !person.emailVerified) throw new NoCustomer("email")
  return person.email
}

/** Sends the request and returns its reference. Anything but a clear yes counts as not sent. */
export async function sendTrade(shop: Storefront, to: NonNullable<Storefront["tradeRequests"]>, person: Person, details: TradeDetails) {
  if (!(await mayDo(shop, person, "trade"))) throw new NoCustomer("closed")
  // Who is asking comes from the sign-in, never from the form: staff may know this address in ERPNext already.
  const body = { ...details, email: provenEmail(person), medusa_customer_id: await customerId(shop, person) }
  let answer: Response, found: { success: boolean; data?: { message: { reference: string } } }
  try {
    answer = await fetch(new URL("/api/method/cetech_commerce_bridge.trade_requests.receive", secret(to.urlEnv)), {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000),
      headers: { "content-type": "application/json", accept: "application/json", authorization: `token ${secret(to.keyEnv)}` }, body: JSON.stringify(body),
    })
    found = yes.safeParse(await answer.json().catch(() => null))
  } catch (error) {
    throw new NoAnswer("Nobody took the trade request", { cause: error })
  }
  if (!answer.ok || !found.data) {
    // The answer can repeat what the person typed, so only its status is logged.
    console.error(JSON.stringify({ event: "trade_request_not_sent", storefront: shop.id, status: answer.status }))
    throw new NoAnswer(`The trade request was answered with ${answer.status}`)
  }
  return found.data.message.reference
}
const yes = z.object({ message: z.object({ received: z.literal(true), reference: z.string().min(1).max(140) }) })

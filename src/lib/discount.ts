import { type Cart, dropCodes, type Line, Refused, useCode } from "./medusa"
import type { Storefront } from "./config"

type Discounted = { items: Pick<Line, "total" | "original_total">[]; total: number; shipping_total: number; original_shipping_total?: number; discount_total?: number; promotions?: Cart["promotions"] }

/** The codes somebody typed. An automatic discount has a code too, but that is the staff's own name for it. */
export const codesOf = (c: Pick<Cart, "promotions">) => (c.promotions ?? []).filter((p) => !p.is_automatic && p.code).map((p) => p.code)

/**
 * The amounts to show, so that they always add up: goods and delivery before any discount, what comes
 * off, and the total. Medusa works them all out. Until delivery is chosen, only the goods count.
 */
export function sums(c: Discounted, withDelivery: boolean) {
  const goods = c.items.reduce((n, i) => n + (i.original_total ?? i.total), 0), now = c.items.reduce((n, i) => n + i.total, 0)
  const off = Math.round((withDelivery ? c.discount_total ?? 0 : goods - now) * 100) / 100
  return { goods, delivery: c.original_shipping_total ?? c.shipping_total, off: Math.max(0, off), codes: codesOf(c), total: withDelivery ? c.total : now }
}

/** What an order came to in the end, after money was paid back. */
export const leftOf = (total: number, refunded: number) => Math.round((total - refunded) * 100) / 100

/** Puts one code on a basket. Medusa takes a code it knows without a word when the basket doesn't fit it, so what counts is whether it is there afterwards. */
async function fits(s: Storefront, id: string, code: string) {
  const c = await useCode(s, id, code)
  // Nobody can pay nothing at the payment company.
  return codesOf(c).includes(code) && (c.total > 0 || !c.items.length)
}

/** One code for each basket, so that two are never added up by accident. When the new one doesn't fit, the old one stays. */
export async function changeCode(s: Storefront, c: Pick<Cart, "id" | "promotions">, typed: string): Promise<"code" | "code_fit" | null> {
  const old = codesOf(c)
  if (old.includes(typed)) return null
  if (old.length) await dropCodes(s, c.id, old)
  let result: "code" | "code_fit" = "code"
  // Staff mostly write codes in capitals, and phones start with one capital only.
  for (const code of new Set([typed, typed.toUpperCase()])) try {
    if (await fits(s, c.id, code)) return null
    result = "code_fit"
    await dropCodes(s, c.id, [code])
    break
  } catch (error) {
    if (!(error instanceof Refused)) throw error
    // Known, but it asks for something this basket doesn't have, such as a signed-in customer.
    if (!/is invalid$/.test(error.message)) { result = "code_fit"; break }
  }
  await carryCodes(s, c.id, old)
  return result
}

/** Codes of an earlier basket, on its copy. One that ended since is left out, and the customer sees another total before paying. */
export async function carryCodes(s: Storefront, id: string, codes: string[]) {
  for (const code of codes) await useCode(s, id, code).catch((e) => { if (!(e instanceof Refused)) throw e })
}

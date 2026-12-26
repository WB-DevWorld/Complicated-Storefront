import { MOMO, type Storefront } from "./config"
import { type Momo, momo, type Order } from "./medusa"

/**
 * Mobile Money by hand. The order comes first and the money after it: Medusa makes the order at once
 * and keeps its goods for 15 minutes, the customer sends the money from their own phone, and staff look
 * for it and confirm. So an order proves nothing here. It is paid when Medusa says so, never before.
 */
export const offersMomo = (shop: Pick<Storefront, "payments">) => shop.payments.some((p) => p.provider === MOMO)
/** The ways to pay a basket in this currency. A Mobile Money account in Ghana takes cedis only. */
export const waysToPay = (shop: Pick<Storefront, "payments">, currency: string) => shop.payments.filter((p) => p.provider !== MOMO || currency.toLowerCase() === "ghs")

type Owing = Pick<Order, "id" | "email" | "payment_status">
/** The Mobile Money of an order that isn't paid or was cancelled. Null for a paid one, and for every other way to pay. */
export const unpaidMomo = async (shop: Storefront, o: Owing) => (/^(authorized|canceled)$/.test(o.payment_status ?? "") ? momo(shop, o.id, o.email) : null)

export type MomoState = "pay" | "checking" | "paid" | "rejected" | "over"
/**
 * What the customer is told. The order's own payment comes before the Mobile Money record: staff can
 * also take the payment or cancel the order with Medusa's ordinary buttons. Nobody is asked to send
 * money for an order that is cancelled, or whose time is up.
 */
export function stateOf(m: Pick<Momo, "status" | "seconds_left">, payment: string | undefined): MomoState {
  if (m.status === "confirmed" || /^(captured|partially_captured|partially_refunded|refunded)$/.test(payment ?? "")) return "paid"
  if (m.status === "rejected") return "rejected"
  if (m.status === "expired" || payment === "canceled") return "over"
  if (m.status === "submitted") return "checking"
  return m.seconds_left > 0 ? "pay" : "over"
}

/** The rules of Medusa's own check (CETECH_Medusa, src/lib/momo.ts), so that a customer hears in their own language what is wrong. */
export const LARGEST = 3 * 1024 * 1024
export function transactionId(typed: unknown) {
  const id = typeof typed === "string" ? typed.replace(/\s+/g, "") : ""
  return /^[A-Za-z0-9.-]{6,40}$/.test(id) ? id : null
}
/** What the file is by its first bytes, whatever it is called. */
export function pictureKind(b: Uint8Array) {
  const has = (at: number, ...bytes: number[]) => bytes.every((x, i) => b[at + i] === x)
  return has(0, 0x89, 0x50, 0x4e, 0x47) ? "image/png" : has(0, 0xff, 0xd8, 0xff) ? "image/jpeg" : has(0, 0x52, 0x49, 0x46, 0x46) && has(8, 0x57, 0x45, 0x42, 0x50) ? "image/webp" : null
}

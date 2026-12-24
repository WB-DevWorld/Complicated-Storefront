import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto"
import { secret, type Storefront } from "./config"

/**
 * The private address of one order, for somebody without an account. Whoever has it sees that order's
 * number, state and products, and can change nothing. The order's id is encrypted, not only signed:
 * Medusa gives the address and phone number of an order to anybody who knows its id and has a shop's
 * public key. The shop is part of the lock, so one shop's link opens nothing in another.
 */
const IV = 12, TAG = 16
const key = () => createHmac("sha256", secret("SESSION_SECRET")).update("order link").digest()
const lockOf = (shop: Pick<Storefront, "id">) => Buffer.from(`order|${shop.id}`)

export function sealOrder(shop: Pick<Storefront, "id">, id: string) {
  const iv = randomBytes(IV), lock = createCipheriv("aes-256-gcm", key(), iv).setAAD(lockOf(shop))
  const hidden = Buffer.concat([lock.update(id, "utf8"), lock.final()])
  return Buffer.concat([iv, lock.getAuthTag(), hidden]).toString("base64url")
}
/** The order's id, or null for anything this shop did not make itself. */
export function openOrder(shop: Pick<Storefront, "id">, link: string) {
  if (!/^[\w-]{40,400}$/.test(link)) return null
  const all = Buffer.from(link, "base64url")
  // One spelling only: base64 can write the same bytes in several ways.
  if (all.toString("base64url") !== link) return null
  try {
    const lock = createDecipheriv("aes-256-gcm", key(), all.subarray(0, IV), { authTagLength: TAG }).setAAD(lockOf(shop)).setAuthTag(all.subarray(IV, IV + TAG))
    return Buffer.concat([lock.update(all.subarray(IV + TAG)), lock.final()]).toString("utf8")
  } catch { return null }
}

/** A link in an old email stops working by itself: half a year after the order. */
const LASTS = 183 * 86_400_000
export const stillOpen = (made: string | undefined, now = Date.now()) => now - Date.parse(made ?? "") < LASTS

/** `url` is the shop's address with the country and language. */
export const orderLink = (url: string, shop: Pick<Storefront, "id">, id: string) => `${url}/order/${sealOrder(shop, id)}`

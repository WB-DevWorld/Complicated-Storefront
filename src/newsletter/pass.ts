import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto"
import { secret, type Storefront } from "@/lib/config"

/**
 * The link in the email that asks people to confirm. It carries the address itself, encrypted, so
 * the shop stores nobody who hasn't confirmed, and no server's log can hold a readable address.
 */
const DAYS = 3, IV = 12, TAG = 16
const key = () => Buffer.from(hkdfSync("sha256", secret("SESSION_SECRET"), "", "newsletter", 32))

export function passFor(shop: Storefront, email: string, now = Date.now()) {
  const iv = randomBytes(IV), c = createCipheriv("aes-256-gcm", key(), iv).setAAD(Buffer.from(shop.id))
  const body = Buffer.concat([c.update(JSON.stringify([email, now + DAYS * 86_400_000])), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url")
}
/** The address, or nothing when the link is too old, was changed, or belongs to another shop. */
export function emailIn(shop: Storefront, pass: string | undefined, now = Date.now()): string | undefined {
  const raw = Buffer.from(pass ?? "", "base64url")
  if (raw.length <= IV + TAG) return undefined
  try {
    const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, IV), { authTagLength: TAG }).setAAD(Buffer.from(shop.id)).setAuthTag(raw.subarray(IV, IV + TAG))
    const [email, until] = JSON.parse(Buffer.concat([d.update(raw.subarray(IV + TAG)), d.final()]).toString()) as [string, number]
    return until > now ? email : undefined
  } catch { return undefined }
}

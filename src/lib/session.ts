import { createHmac, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { secret, type Storefront } from "./config"

/**
 * What the browser keeps: which basket and which orders are its own. Each value is signed with
 * the shop, the country and its purpose, so it can't be made up or moved to another shop.
 */
type Purpose = "cart" | "order" | "pay"
const sign = (text: string) => createHmac("sha256", secret("SESSION_SECRET")).update(text).digest("base64url")

export function seal(scope: string, value: string) {
  return `${value}~${sign(`${scope}|${value}`)}`
}
export function unseal(scope: string, sealed: string | undefined) {
  const cut = sealed?.lastIndexOf("~") ?? -1
  if (!sealed || cut < 1) return undefined
  const value = sealed.slice(0, cut)
  const a = Buffer.from(sealed.slice(cut + 1)), b = Buffer.from(sign(`${scope}|${value}`))
  return a.length === b.length && timingSafeEqual(a, b) ? value : undefined
}

// "pay" has no country: the payment page returns to one address for the whole shop.
const nameOf = (s: Storefront, purpose: Purpose, country: string) => ["sf", s.id, purpose, country].filter(Boolean).join("_")
const scopeOf = (s: Storefront, purpose: Purpose, country: string) => [s.id, purpose, country].join("|")

export async function read(s: Storefront, purpose: Purpose, country = "") {
  return unseal(scopeOf(s, purpose, country), (await cookies()).get(nameOf(s, purpose, country))?.value)
}
export async function keep(s: Storefront, purpose: Purpose, value: string, country = "") {
  ;(await cookies()).set(nameOf(s, purpose, country), seal(scopeOf(s, purpose, country), value), {
    httpOnly: true, sameSite: "lax", secure: s.publicOrigin.startsWith("https:"), path: s.publicPath || "/", maxAge: 30 * 86400,
  })
}
export async function forget(s: Storefront, purpose: Purpose, country = "") {
  ;(await cookies()).set(nameOf(s, purpose, country), "", { path: s.publicPath || "/", maxAge: 0 })
}

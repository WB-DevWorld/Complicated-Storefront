import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"
import { cookies } from "next/headers"
import { secret, type Storefront } from "./config"

/**
 * What somebody typed in the address form when a box was wrong, so they don't type it all again. It
 * goes back to their own browser only, encrypted, for ten minutes: not into the page's address, a log
 * or Medusa. The shop and the country are part of the seal, so it opens nowhere else.
 */
export const BOXES = ["name", "phone", "email", "address_1", "address_2", "city", "province", "postal_code", "business", "tin"] as const
export type Box = (typeof BOXES)[number]
export type Fault = "empty" | "long" | "phone" | "email" | "region" | "postcode"
export type Typed = { values: Partial<Record<Box, string>>; wrong: Partial<Record<Box, Fault>>; keep?: boolean }

/** The longest sealed text that a cookie takes: a browser drops one that is too large. */
export const ROOM = 3500
const MOST = 200
const key = () => createHash("sha256").update(`typed|${secret("SESSION_SECRET")}`).digest()
const nameOf = (s: Storefront, country: string) => `sf_${s.id}_typed_${country}`
const scopeOf = (s: Storefront, country: string) => Buffer.from(`${s.id}|${country}`)

export function lock(scope: Buffer, typed: object) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv).setAAD(scope)
  const body = Buffer.concat([c.update(JSON.stringify(typed), "utf8"), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url")
}
export function unlock<T = Typed>(scope: Buffer, sealed: string | undefined): T | undefined {
  if (!sealed) return undefined
  try {
    const all = Buffer.from(sealed, "base64url"), d = createDecipheriv("aes-256-gcm", key(), all.subarray(0, 12)).setAAD(scope).setAuthTag(all.subarray(12, 28))
    return JSON.parse(Buffer.concat([d.update(all.subarray(28)), d.final()]).toString("utf8")) as T
  } catch { return undefined }
}
export async function keepTyped(s: Storefront, country: string, typed: Typed) {
  const values = Object.fromEntries(Object.entries(typed.values).map(([k, v]) => [k, v.slice(0, MOST)])), scope = scopeOf(s, country)
  let sealed = lock(scope, { ...typed, values })
  // When it has no room, at least the boxes to look at are marked.
  if (sealed.length > ROOM) sealed = lock(scope, { values: {}, wrong: typed.wrong })
  ;(await cookies()).set(nameOf(s, country), sealed, { httpOnly: true, sameSite: "lax", secure: s.publicOrigin.startsWith("https:"), path: s.publicPath || "/", maxAge: 600 })
}
export const typedBefore = async (s: Storefront, country: string) => unlock(scopeOf(s, country), (await cookies()).get(nameOf(s, country))?.value)
export async function forgetTyped(s: Storefront, country: string) {
  const jar = await cookies()
  if (jar.has(nameOf(s, country))) jar.set(nameOf(s, country), "", { path: s.publicPath || "/", maxAge: 0 })
}

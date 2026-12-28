import { createPrivateKey, type KeyObject, sign } from "node:crypto"

/** What a store's sales channel says in Medusa: who gets the money of its sales, and where a customer goes back to. */
export type Core = { store: string; kind: "single" | "marketplace"; receiving?: string; percent?: number; fixed?: number; currency?: string; returnTo?: string; label?: string }

/** Ours alone. Everybody with an admin key can change a channel in Medusa, and only this key makes the change count. */
export function signKey(env: Record<string, string | undefined> = process.env): KeyObject | null {
  const text = env.CORE_SIGN_KEY?.trim()
  if (!text) return null
  try {
    const key = createPrivateKey({ key: JSON.parse(text), format: "jwk" })
    if (key.asymmetricKeyType === "ed25519") return key
  } catch { /* Said below, without the key. */ }
  throw new Error("CORE_SIGN_KEY is no private Ed25519 key. pnpm sign-key makes one")
}

/** Medusa builds the same text (src/lib/paystack-core.ts there), and both sides test one example. It holds the channel, so that a copy on another channel is worth nothing. */
export const signedText = (channel: string, c: Core, version: number) =>
  JSON.stringify(["core-1", channel, c.store, c.kind, c.receiving ?? null, c.percent ?? null, c.fixed ?? null, c.currency ?? null, c.returnTo ?? null, c.label ?? null, version])

/** `version` grows with every change: once Medusa has seen a newer one, an older one is refused. */
export function signed(channel: string, core: Core, version: number, key: KeyObject) {
  if (!Number.isSafeInteger(version)) throw new Error("This version is too long to be signed")
  return { ...core, version, signature: sign(null, Buffer.from(signedText(channel, core, version)), key).toString("base64url") }
}

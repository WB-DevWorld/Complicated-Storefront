import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, type KeyObject } from "node:crypto"
import type { PayloadRequest } from "payload"
import { open, seal } from "@/lib/vault"
import { refuse } from "./access"

/**
 * The keys of a shop: what each kind must look like, the name it has in the shop's record, and its
 * public half. The collection is in keys.ts. Nothing here returns a key to a person.
 */
export type Kind = "medusa" | "customer" | "signin"
const ENDS: Record<Kind, string> = { medusa: "MEDUSA_KEY", customer: "CUSTOMER_KEY", signin: "SIGNIN_KEY" }
export const vaultOn = () => (process.env.VAULT_KEY ?? "").length >= 32
/** blue-door -> BLUE_DOOR_MEDUSA_KEY. The shop's server takes no other names. */
export const nameOf = (shop: string, kind: Kind) => `${shop.toUpperCase().replaceAll("-", "_")}_${ENDS[kind]}`

type Row = { kind: Kind; sealed?: string | null; sealedFor?: string | null; ready?: boolean | null }
export type Own = Partial<Record<Kind, { name: string; sealed: string }>>
/** The keys a record may use. One of a pair waits until somebody says that the other side has its public half. */
export const ownKeys = (shop: string | null | undefined, rows: Row[]): Own => Object.fromEntries(rows.flatMap((r) =>
  shop && r.sealed && r.sealedFor === shop && (r.kind === "medusa" || r.ready) ? [[r.kind, { name: nameOf(shop, r.kind), sealed: r.sealed }]] : []))

const b64 = (x: string | Buffer) => createHash("sha256").update(x).digest("base64url")
function publicOf(kind: Kind, shop: string, key: KeyObject) {
  const half = createPublicKey(key), jwk = half.export({ format: "jwk" })
  // Medusa keeps one list for all shops, SHOP_SIGN_IN_KEYS (docs/plan/MEDUSA-CUSTOMER-SIGN-IN.md).
  if (kind === "customer") return JSON.stringify({ [shop]: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y } })
  // The key's number is the one the sign-in kit sends: RFC 7638, with the parts in this order.
  const number = b64(JSON.stringify(jwk.kty === "EC" ? { crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y } : { e: jwk.e, kty: jwk.kty, n: jwk.n }))
  return `${half.export({ type: "spki", format: "pem" }).toString().trim()}\n\nThe same as a JWK:\n${JSON.stringify({ ...jwk, kid: number, use: "sig" })}`
}
/** As its reader wants it: Medusa's note takes one line of base64 (src/auth/customer.ts), the sign-in kit a PEM. */
const written = (kind: Kind, key: KeyObject) => kind === "customer" ? key.export({ type: "pkcs8", format: "der" }).toString("base64") : key.export({ type: "pkcs8", format: "pem" }).toString()
function privateKey(kind: Kind, text: string): KeyObject {
  try {
    const key = text.includes("BEGIN") ? createPrivateKey(text) : createPrivateKey({ key: Buffer.from(text, "base64"), format: "der", type: "pkcs8" })
    if (key.asymmetricKeyType === "ec" && key.asymmetricKeyDetails?.namedCurve === "prime256v1") return key
    if (kind === "signin" && key.asymmetricKeyType === "rsa") return key
  } catch { /* said below, without the text: it could be a key */ }
  return refuse("This is not a private key this shop can use. It needs a P-256 key, as a PEM or as one line of base64.", 400)
}

/** What is kept of a key that was typed, or of a pair made here when `text` is left out. */
export function lockUp(shop: string, kind: Kind, text?: string) {
  // The names in a record begin with a letter.
  if (!/^[a-z]/.test(shop)) refuse("Keys need a shop whose short name begins with a letter.", 400)
  if (!text && kind === "medusa") refuse("Medusa makes this key. Copy it from there.", 400)
  let value = text ?? "", publicHalf: string | null = null, last: string | null = null
  if (kind === "medusa") {
    if (/^sk_/.test(value)) refuse("This is a secret key of Medusa's admin. The shop needs the publishable one, which starts with pk_. Take that secret key back in Medusa: it has left its place.", 400)
    if (!/^pk_[A-Za-z0-9_-]{1,200}$/.test(value)) refuse("A publishable key of Medusa starts with pk_.", 400)
    if (value.length >= 24) last = value.slice(-4)
  } else {
    const key = text ? privateKey(kind, text) : generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey
    value = written(kind, key); publicHalf = publicOf(kind, shop, key)
  }
  const setting = nameOf(shop, kind)
  return { setting, sealed: seal(shop, setting, value), sealedFor: shop, publicHalf, last }
}

/** A shop's short name can change until it is public. Its keys are locked for that name, so they are locked again. */
export async function reseal(req: PayloadRequest, shop: { id: number; key?: string | null }) {
  if (!shop.key) return
  const { docs } = await req.payload.find({ collection: "keys", where: { and: [{ shop: { equals: shop.id } }, { sealedFor: { not_equals: shop.key } }] }, depth: 0, pagination: false, overrideAccess: true, showHiddenFields: true, req })
  for (const k of docs) {
    let value: string
    try { value = open(k.sealedFor!, nameOf(k.sealedFor!, k.kind), k.sealed!) } catch { return refuse("The shop's keys are locked for its present short name, and can't be opened here. Remove them under Keys before you change the short name.", 400) }
    await req.payload.db.updateOne({ collection: "keys", id: k.id, data: lockUp(shop.key, k.kind, value), req })
  }
}

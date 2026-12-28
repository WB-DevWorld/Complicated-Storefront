import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

/**
 * Keys that staff type in the dashboard travel and rest locked. The dashboard locks one with
 * VAULT_KEY, and the shop, which has the same VAULT_KEY, opens it in memory only. The shop's id and
 * the key's name are part of the lock, so a value moved to another shop or another name opens nothing.
 * Both servers use this one file. No message here ever holds a value.
 */
const IV = 12, TAG = 16, SHORTEST = 32

function lockKey() {
  const typed = process.env.VAULT_KEY ?? ""
  if (typed.length < SHORTEST) throw new Error(`VAULT_KEY is not set, or has fewer than ${SHORTEST} characters`)
  return createHash("sha256").update(`shop-keys|${typed}`).digest()
}
const bound = (shop: string, name: string) => Buffer.from(`${shop}|${name}`)

/** `v1.<iv>.<ciphertext and tag>`, both in base64url. */
export function seal(shop: string, name: string, value: string) {
  const iv = randomBytes(IV), lock = createCipheriv("aes-256-gcm", lockKey(), iv).setAAD(bound(shop, name))
  const hidden = Buffer.concat([lock.update(value, "utf8"), lock.final(), lock.getAuthTag()])
  return `v1.${iv.toString("base64url")}.${hidden.toString("base64url")}`
}
export function open(shop: string, name: string, sealed: string) {
  const key = lockKey(), [version, iv = "", hidden = "", ...more] = sealed.split("."), start = Buffer.from(iv, "base64url"), all = Buffer.from(hidden, "base64url")
  try {
    if (version !== "v1" || more.length || start.length !== IV || all.length <= TAG) throw new Error()
    const lock = createDecipheriv("aes-256-gcm", key, start, { authTagLength: TAG }).setAAD(bound(shop, name)).setAuthTag(all.subarray(-TAG))
    return Buffer.concat([lock.update(all.subarray(0, -TAG)), lock.final()]).toString("utf8")
  } catch { throw new Error(`${name} can't be opened: it was locked with another VAULT_KEY, or for another shop or name`) }
}

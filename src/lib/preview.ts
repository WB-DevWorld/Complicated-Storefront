import { createHmac, timingSafeEqual } from "node:crypto"
import { secret, type Storefront } from "./config"

/**
 * A draft from the operator dashboard is shown on the preview address, to people who came from a
 * link the dashboard signed. The link holds for some hours, and only for that one shop.
 */
export const previewId = (id: string) => `${id}--draft`
/** The shop a draft belongs to. Any other shop is its own. */
export const originalId = (id: string) => id.replace(/--draft$/, "")
const sign = (id: string, until: string) => createHmac("sha256", secret("SETTINGS_KEY")).update(`preview|${id}|${until}`).digest("base64url")

/** For the dashboard: what goes after ?preview= in a link to this shop's draft. */
export const previewPass = (id: string, until: number) => `${until}.${sign(id, String(until))}`

export function passHolds(id: string, pass: string | null | undefined, now = Date.now()) {
  const [until = "", sig = ""] = (pass ?? "").split(".")
  if (!/^\d{13}$/.test(until) || Number(until) < now) return false
  const a = Buffer.from(sig), b = Buffer.from(sign(id, until))
  return a.length === b.length && timingSafeEqual(a, b)
}

/** What a browser keeps after it followed such a link. */
export const previewCookie = (id: string) => `sf_${id}_preview`

/** Somebody on the preview address without a pass for the shop that the address names. */
export function strangerTo(host: string, url: URL, cookie: (name: string) => string | undefined) {
  const origin = process.env.PREVIEW_ORIGIN
  if (!origin || host.toLowerCase() !== new URL(origin).host) return false
  const id = previewId(url.pathname.split("/")[1] ?? "")
  return !passHolds(id, url.searchParams.get("preview")) && !passHolds(id, cookie(previewCookie(id)))
}
export const ENDED = "This preview has ended. Open it again from the dashboard."

/** null lets the visitor in. */
export function previewGate(shop: Storefront, url: URL, cookie: (name: string) => string | undefined): Response | null {
  const name = previewCookie(shop.id), given = url.searchParams.get("preview")
  if (passHolds(shop.id, given)) {
    const to = new URLSearchParams(url.searchParams)
    to.delete("preview")
    const secure = shop.publicOrigin.startsWith("https:") ? "; Secure" : ""
    return new Response(null, { status: 303, headers: {
      location: `${shop.publicOrigin}${url.pathname}${to.size ? `?${to}` : ""}`, "cache-control": "no-store",
      "set-cookie": `${name}=${given}; Path=${shop.publicPath || "/"}; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, Math.floor((Number(given!.split(".")[0]) - Date.now()) / 1000))}${secure}`,
    } })
  }
  if (passHolds(shop.id, cookie(name))) return null
  return new Response(ENDED, { status: 403, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex", "cache-control": "no-store" } })
}

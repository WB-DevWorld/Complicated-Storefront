import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { publicBase, secret, type Storefront } from "@/lib/config"
import { DRAWN, KEPT } from "@/settings/picture"

/**
 * Addresses of resized pictures. Each is signed for one shop, so nobody can use this server to
 * fetch or resize anything we did not put on a page ourselves.
 */
export const WIDTHS = [240, 400, 640, 800, 960, 1600] as const

const sign = (shop: Storefront, width: number, source: string) =>
  createHmac("sha256", secret("SESSION_SECRET")).update(`media|${shop.id}|${width}|${source}`).digest("base64url").slice(0, 22)

/** The original's own file name, which search engines read, with our ending. */
export function fileName(source: string) {
  const last = new URL(source).pathname.split("/").pop() ?? ""
  let plain = last
  try { plain = decodeURIComponent(last) } catch { /* not encoded properly: use it as it is */ }
  return `${plain.replace(/\.\w{2,5}$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "picture"}.webp`
}

export function mayResize(shop: Storefront, source: string) {
  if (KEPT.test(source)) return true
  if (!URL.canParse(source)) return false
  const { protocol, hostname, port } = new URL(source)
  // Only a shop that is itself on plain http, on a developer's machine, may read pictures over it.
  const safe = protocol === "https:" ? port === "" : protocol === "http:" && shop.publicOrigin.startsWith("http:")
  return safe && shop.media.hosts.includes(hostname)
}
export function resizedPath(shop: Storefront, width: number, source: string) {
  return `${shop.publicPath}/media/${width}/${sign(shop, width, source)}/${Buffer.from(source).toString("base64url")}/${fileName(source)}`
}
/** One size of a picture with its full address, for structured data and social previews. */
export const resizedUrl = (shop: Storefront, width: (typeof WIDTHS)[number], source: string) =>
  mayResize(shop, source) ? publicBase(shop) + resizedPath(shop, width, source).slice(shop.publicPath.length) : source

/** Where the logo is when the record holds it as a drawing (src/app/s/[storefront]/icons). A changed drawing gets another address. */
export const drawnPath = (shop: Storefront, source: string) => (DRAWN.test(source) ? `${shop.publicPath}/icons/logo.svg?v=${createHash("sha256").update(source).digest("hex").slice(0, 10)}` : undefined)

/** A picture's address for others, such as search engines. One from the dashboard, or a drawing, has only the shop's own. */
export function outside(shop: Storefront, source: string | undefined) {
  if (!source) return source
  if (KEPT.test(source)) return resizedUrl(shop, 960, source)
  const drawn = drawnPath(shop, source)
  return drawn ? publicBase(shop) + drawn.slice(shop.publicPath.length) : source
}

export type Asked = { width: string; sig: string; source: string; name: string }
/** The picture an address asks for, or null when we did not write the address. */
export function readAddress(shop: Storefront, asked: Asked) {
  const width = WIDTHS.find((w) => String(w) === asked.width)
  const source = Buffer.from(asked.source, "base64url").toString()
  if (!width || !mayResize(shop, source) || asked.name !== fileName(source)) return null
  const a = Buffer.from(asked.sig), b = Buffer.from(sign(shop, width, source))
  return a.length === b.length && timingSafeEqual(a, b) ? { width, source } : null
}

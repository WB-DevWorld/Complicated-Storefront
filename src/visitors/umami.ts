import { isIP } from "node:net"
import { z } from "zod"
import type { Storefront } from "@/lib/config"
import { atMost } from "@/lib/limit"

/** Where this shop's page views go, or undefined when nothing is counted. */
export function counter(shop: Storefront) {
  const url = shop.visitors && !shop.preview ? process.env[shop.visitors.urlEnv] : undefined
  return url && URL.canParse(url) ? { url, website: shop.visitors!.websiteId } : undefined
}

/** What a page tells the shop. Anything that doesn't fit is refused, so nothing else can travel on. */
export const viewSchema = z.strictObject({
  path: z.string().max(400), query: z.string().max(2000).default(""), from: z.string().max(2000).default(""),
  screen: z.string().regex(/^\d{1,5}x\d{1,5}$/).optional(), language: z.string().regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/).optional(),
})
export type View = z.infer<typeof viewSchema>

/** Pages whose whole address may be told, and pages of which only the kind is: their address can name an order or a person. */
const WHOLE = ["products", "categories", "collections", "brands", "articles", "pages", "checkout"]
const KIND = ["search", "basket", "saved", "compare", "quick-order", "newsletter", "waiting", "order", "account"]
const TAGS = ["utm_source", "utm_medium", "utm_campaign"]

/** The address to count, inside the shop. Null when it isn't a page of this shop. */
export function addressOf(shop: Storefront, path: string) {
  if (path !== shop.publicPath && !path.startsWith(`${shop.publicPath}/`)) return null
  const [country = "", lang = "", kind, ...more] = path.slice(shop.publicPath.length).split("/").filter(Boolean)
  if (!/^[a-z]{2}$/.test(country) || !/^[a-z]{2}$/.test(lang)) return null
  const start = `${shop.publicPath}/${country}/${lang}`
  if (!kind) return start
  if (KIND.includes(kind)) return `${start}/${kind}`
  if (!WHOLE.includes(kind)) return `${start}/other`
  return [start, kind, ...more.slice(0, 3).filter((x) => /^[a-z0-9._-]{1,120}$/i.test(x))].join("/")
}
/** Campaign words only. What people searched for and the advertisers' numbers for a click are dropped. */
function tagsOf(query: string) {
  const asked = new URLSearchParams(query), kept = new URLSearchParams()
  for (const name of TAGS) { const value = asked.get(name); if (value && /^[\w .+-]{1,60}$/.test(value) && !/\d{6}/.test(value)) kept.set(name, value) }
  return kept.size ? `?${kept}` : ""
}
/** The other website somebody came from: its name, never the page. */
function siteOf(shop: Storefront, from: string) {
  if (!URL.canParse(from)) return ""
  const { origin, protocol } = new URL(from)
  return /^https?:$/.test(protocol) && origin !== shop.publicOrigin ? `${origin}/` : ""
}
export function payloadOf(shop: Storefront, website: string, view: View) {
  const address = addressOf(shop, view.path)
  return address === null ? null : { website, hostname: new URL(shop.publicOrigin).hostname, url: address + tagsOf(view.query), referrer: siteOf(shop, view.from), screen: view.screen, language: view.language }
}

/**
 * The visitor's own address, from which Umami works out the country and which it doesn't keep. Without it
 * everybody would look like one visitor. These headers count for statistics only: a made-up one harms nobody.
 */
export function visitorAddress(shop: Storefront, h: Pick<Headers, "get">) {
  const said = shop.edgeKeyEnv ? h.get("x-client-ip") : h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",").at(-1)
  const address = said?.trim() ?? ""
  return isIP(address) ? address : undefined
}

const PATIENCE = 3_000
const mayComplain = atMost(600_000)
/** Umami being away costs a count and nothing else. */
export async function tell(to: { url: string; website: string }, shop: Storefront, view: View, h: Pick<Headers, "get">) {
  const payload = payloadOf(shop, to.website, view), address = visitorAddress(shop, h)
  // A visitor without an address would be mixed up with every other one.
  if (!payload || !address) return
  try {
    const answer = await fetch(new URL("/api/send", to.url), {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE),
      headers: { "content-type": "application/json", "user-agent": h.get("user-agent") ?? "", "x-visitor-ip": address },
      body: JSON.stringify({ type: "event", payload }),
    })
    await answer.body?.cancel()
    if (!answer.ok) throw new Error(`it answered ${answer.status}`)
  } catch (error) {
    if (mayComplain(shop.id, 1)) console.error(JSON.stringify({ event: "visit_not_sent", storefront: shop.id, reason: (error as Error).message }))
  }
}

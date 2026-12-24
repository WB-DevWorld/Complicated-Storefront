import type { Storefront } from "./config"
import { countryOpen, languagesFor } from "./countries"

export type Resolved =
  | { kind: "none" }
  | { kind: "redirect"; to: string; permanent: boolean }
  | { kind: "page"; storefront: Storefront; path: string }

/** Pages of the whole shop, by public path, and the route that serves each. */
const SHOP_WIDE = new Map([
  ["", "/choose"], ["/payment/return", "/payment/return"], ["/payment/checking", "/checking"],
  ["/sitemap.xml", "/sitemap"], ["/manifest.webmanifest", "/install"],
  ["/sw.js", "/worker"], ["/offline", "/offline"], ["/vitals", "/vitals"],
])

/** Finds the shop and the page from the address. The longest path wins when shops share a host. */
export function resolve(list: Storefront[], host: string, pathname: string): Resolved {
  const name = host.toLowerCase()
  const shop = list
    .filter((s) => s.hosts.includes(name) && (pathname === s.publicPath || pathname.startsWith(s.publicPath + "/")))
    .sort((a, b) => b.publicPath.length - a.publicPath.length)[0]
  if (!shop) return { kind: "none" }

  const rest = pathname.slice(shop.publicPath.length).replace(/\/+$/, "")
  const page = (path: string): Resolved => ({ kind: "page", storefront: shop, path: `/s/${shop.id}${path}` })
  const wide = SHOP_WIDE.get(rest)
  if (wide) return page(wide)
  if (/^\/(media|icons)\//.test(rest)) return page(rest)

  const [, first = "", second = "", ...more] = rest.split("/")
  const country = first.toLowerCase()
  if (!countryOpen(shop, country)) return { kind: "none" }
  const languages = languagesFor(shop, country)
  const base = shop.publicOrigin + shop.publicPath
  if (second === "") return { kind: "redirect", to: `${base}/${country}/${languages[0]}`, permanent: false }
  const language = second.toLowerCase()
  if (!languages.some((l) => l === language)) return { kind: "none" }
  const tail = more.length ? "/" + more.join("/") : ""
  if (first !== country || second !== language) return { kind: "redirect", to: `${base}/${country}/${language}${tail}`, permanent: true }
  return page(`/${country}/${language}${tail}`)
}

import { hostsNow, type Storefront } from "./config"
import { countryOpen, languagesFor } from "./countries"

export type Resolved =
  | { kind: "none" }
  | { kind: "redirect"; to: string; permanent: boolean; /** From a domain the shop had before. */ former?: true }
  | { kind: "page"; storefront: Storefront; path: string }

/** Pages of the whole shop, by public path, and the route that serves each. */
const SHOP_WIDE = new Map([
  ["", "/choose"], ["/countries", "/choose"], ["/payment/return", "/payment/return"], ["/payment/checking", "/checking"],
  ["/sitemap.xml", "/sitemap"], ["/robots.txt", "/robots"], ["/llms.txt", "/llms"], ["/indexnow.txt", "/indexnow"],
  ["/manifest.webmanifest", "/install"], ["/sw.js", "/worker"], ["/offline", "/offline"], ["/vitals", "/vitals"], ["/visits", "/visits"], ["/lists", "/lists"], ["/order-placed", "/order-placed"], ["/account", "/account"],
])
/** Shop-wide folders. None has two letters, so none can be taken for a country. */
const SHOP_FOLDER = /^\/(account|icons|media|sitemaps)\/[^/]/

/** Finds the shop and the page from the address. The longest path wins when shops share a host. */
export function resolve(list: Storefront[], host: string, pathname: string): Resolved {
  const name = host.toLowerCase()
  const at = (hosts: (s: Storefront) => string[]) => list
    .filter((s) => hosts(s).includes(name) && (pathname === s.publicPath || pathname.startsWith(s.publicPath + "/")))
    .sort((a, b) => b.publicPath.length - a.publicPath.length)[0]
  const shop = at((s) => s.hosts)
  if (!shop) {
    // A domain that any shop uses now is never an earlier one, so two redirects can't send somebody round and round.
    const former = at((s) => s.formerHosts)
    return former && !list.some((s) => hostsNow(s).includes(name)) ? { kind: "redirect", to: former.publicOrigin + pathname, permanent: true, former: true } : { kind: "none" }
  }

  const rest = pathname.slice(shop.publicPath.length).replace(/\/+$/, "")
  const page = (path: string): Resolved => ({ kind: "page", storefront: shop, path: `/s/${shop.id}${path}` })
  const wide = SHOP_WIDE.get(rest)
  if (wide) return page(wide)
  if (SHOP_FOLDER.test(rest)) return page(rest)
  const moved = Object.hasOwn(shop.redirects, rest) ? shop.redirects[rest] : undefined
  if (moved) return { kind: "redirect", to: shop.publicOrigin + shop.publicPath + moved, permanent: true }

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

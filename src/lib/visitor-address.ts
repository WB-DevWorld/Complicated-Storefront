import { BlockList, isIP } from "node:net"
import type { Storefront } from "./config"

/** Cloudflare's own networks, from https://www.cloudflare.com/ips. A network missing here would make many visitors look like one, so compare the list at each review of the documents. */
const CLOUDFLARE = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20",
  "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
]
const cloudflare = new BlockList()
for (const net of CLOUDFLARE) { const [at = "", bits] = net.split("/"); cloudflare.addSubnet(at, Number(bits), at.includes(":") ? "ipv6" : "ipv4") }
const kind = (address: string) => (address.includes(":") ? "ipv6" : "ipv4")

/** Our own machines, never a visitor: another proxy, or Docker hiding who called. */
const INSIDE = /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\.|^(::1?$|f[cd]|fe[89ab])/

/** One way of writing each address, or null. */
function tidy(said: string | null | undefined): string | null {
  const s = said?.trim() ?? ""
  if (!isIP(s) || s.includes("%")) return null
  if (!s.includes(":")) return s
  const short = new URL(`http://[${s}]`).hostname.slice(1, -1), mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(short)
  if (!mapped) return short
  const n = parseInt(mapped[1]!, 16) * 65536 + parseInt(mapped[2]!, 16)
  return [24, 16, 8, 0].map((by) => (n >>> by) & 255).join(".")
}
/** A home or phone gets a whole IPv6 network and may change its address inside it at will. */
function household(address: string) {
  if (!address.includes(":")) return address
  const [head = "", tail] = address.split("::"), start = head.split(":").filter(Boolean), end = tail?.split(":").filter(Boolean) ?? []
  return `${[...start, ...Array<string>(8 - start.length - end.length).fill("0"), ...end].slice(0, 4).join(":")}::/64`
}

/** The router writes who called it at the end, whatever the visitor wrote before. */
function byRouter(h: Pick<Headers, "get">) {
  const caller = tidy(h.get("x-forwarded-for")?.split(",").at(-1))
  if (!caller || INSIDE.test(caller)) return null
  if (!cloudflare.check(caller, kind(caller))) return caller
  // Cloudflare names its visitor and overwrites what the visitor wrote. Only a program that runs at
  // Cloudflare can choose the name, and Cloudflare marks its requests: those count by who called.
  return h.get("cf-worker") ? caller : tidy(h.get("cf-connecting-ip"))
}

/**
 * Whom a limit counts, from a header that the visitor can't write. Null when nobody trustworthy says:
 * then nothing is limited, because everybody would share one count and stop each other.
 *
 * With an edge key the website in front says it, and proxy.ts has checked the key. Without one, the
 * server must declare ADDRESS_FROM=router: every request comes through a router that adds the caller
 * to x-forwarded-for (deploy/compose.yml).
 */
export function visitorOf(shop: Pick<Storefront, "edgeKeyEnv">, h: Pick<Headers, "get">): string | null {
  const address = shop.edgeKeyEnv ? tidy(h.get("x-client-ip")) : process.env.ADDRESS_FROM === "router" ? byRouter(h) : null
  return address && household(address)
}

import { Resolver } from "node:dns/promises"

/** Asks DNS whether a domain is the brand's, and whether it points here. */
export type Lookup = { resolveTxt: (name: string) => Promise<string[][]>; resolveCname: (name: string) => Promise<string[]> }
/** Public ones by default: the server's own may keep an old answer, or know names that the internet doesn't. */
export function publicLookup(): Lookup {
  const resolver = new Resolver({ timeout: 2500, tries: 2 })
  resolver.setServers((process.env.DNS_SERVERS || "1.1.1.1,8.8.8.8").split(",").map((s) => s.trim()))
  return resolver
}

export const proofName = (host: string) => `_shop-verify.${host}`
export const proofValue = (token: string) => `shop-verify=${token}`
/**
 * "gone" only when DNS says for certain that there is no such record. A timeout, a refusal or a
 * broken server is "unknown", and never counts against a brand.
 */
export type Seen = "there" | "gone" | "unknown"
const CERTAIN = new Set(["ENOTFOUND", "ENODATA"])
export async function seesProof(dns: Lookup, host: string, token: string): Promise<Seen> {
  try {
    // A long record comes in pieces.
    return (await dns.resolveTxt(proofName(host))).some((parts) => parts.join("").trim() === proofValue(token)) ? "there" : "gone"
  } catch (error) { return CERTAIN.has((error as { code?: string }).code ?? "") ? "gone" : "unknown" }
}
/** Only good news counts: a bare domain, or one behind Cloudflare's own proxy, points here without a CNAME that anybody can see. */
export async function pointsTo(dns: Lookup, host: string, target: string) {
  try { return (await dns.resolveCname(host)).some((to) => to.toLowerCase().replace(/\.$/, "") === target) } catch { return false }
}

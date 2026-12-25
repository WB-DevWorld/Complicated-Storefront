import { readFileSync } from "node:fs"
import { isIP } from "node:net"
import { domainToASCII } from "node:url"

/** What may be a brand's domain, and which addresses are the platform's own. Nothing here asks the network. */
const { env } = process
const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/, WORD = /^([a-z]{2,63}|xn--[a-z0-9-]{1,59})$/
/** Names that only exist inside a computer or a company's network, so nobody can prove them. */
const INSIDE = new Set(["localhost", "local", "internal", "lan", "home", "arpa", "test", "invalid", "example", "onion"])

export class BadHost extends Error {}
/** The host name as it is kept: small letters, letters such as é in the form DNS uses, no dot at the end. */
export function cleanHost(typed: unknown): string {
  const said = typeof typed === "string" ? typed.trim() : ""
  if (!said) throw new BadHost("Write the domain, such as www.brand.com")
  if (/[/:@?#\s]/.test(said)) throw new BadHost("Only the domain itself, such as www.brand.com, without https:// and without a page")
  if (isIP(said)) throw new BadHost("This is the number of a computer, not a domain")
  const host = domainToASCII(said.replace(/\.$/, "")), labels = host.split(".")
  if (isIP(host)) throw new BadHost("This is the number of a computer, not a domain") // 0x7f.1 and the like
  // Its proof stands at _shop-verify.<host>, and a name in DNS has at most 253 letters.
  if (!host || host.length > 240 || labels.length < 2 || !labels.every((l) => LABEL.test(l)) || !WORD.test(labels.at(-1)!)) throw new BadHost("This is not a whole domain. It should look like www.brand.com")
  if (INSIDE.has(labels.at(-1)!)) throw new BadHost("This name can't be reached from the internet")
  return host
}

/** Second parts under which people register names, such as brand.com.gh. Only for advice, so a missing one does no harm. */
const SECOND = new Set(["com", "co", "org", "net", "edu", "gov", "ac", "or", "ne"])
/** A domain with nothing in front of it. DNS doesn't let it be a CNAME, so it needs other advice. */
export function isBare(host: string) {
  const l = host.split(".")
  return l.length === 2 || (l.length === 3 && l[2]!.length === 2 && SECOND.has(l[1]!))
}

const hostOf = (origin: string | undefined) => { try { return origin ? new URL(origin).host : undefined } catch { return undefined } }
export const platformDomain = () => env.PLATFORM_DOMAIN?.trim().toLowerCase().replace(/^\*?\.|\.$/g, "") || undefined
export const platformTarget = () => env.PLATFORM_TARGET?.trim().toLowerCase().replace(/\.$/, "") || undefined
export const under = (host: string, top: string | undefined) => Boolean(top) && (host === top || host.endsWith(`.${top}`))

/** The addresses in the file this server was released with. They were set up by hand, so they are always right. */
let fromFile: { file?: string; hosts: Set<string> } = { hosts: new Set() }
export function serverHosts(): Set<string> {
  const file = env.IMPORT_FILE
  if (fromFile.file === file) return fromFile.hosts
  const hosts = new Set<string>()
  if (file) try {
    for (const s of JSON.parse(readFileSync(file, "utf8")) as { hosts?: string[]; publicOrigin?: string }[]) for (const h of [...(s.hosts ?? []), hostOf(s.publicOrigin)]) if (h) hosts.add(h)
  } catch { /* seed.ts says loudly when the file is wrong */ }
  fromFile = { file, hosts }
  return hosts
}
/** Addresses of the platform itself: no brand can bring them, or a name below them. */
export const isPlatforms = (host: string) =>
  [platformDomain(), platformTarget(), hostOf(env.DASHBOARD_ORIGIN), hostOf(env.PREVIEW_ORIGIN), hostOf(env.ACCESSLOBBY_ISSUER), ...serverHosts()].some((h) => under(host, h?.replace(/:\d+$/, "")))

/** Short names that would look like the platform speaking, or that its own servers may need. */
const KEPT = new Set(["www", "admin", "api", "app", "dashboard", "mail", "status", "support", "account", "login", "preview", "staging", "customers"])
/** The address every shop has without doing anything, once PLATFORM_DOMAIN is set. */
export function platformHost(key: unknown): string | undefined {
  const top = platformDomain()
  if (!top || typeof key !== "string" || !LABEL.test(key) || KEPT.has(key)) return undefined
  const host = `${key}.${top}`
  return [platformTarget(), hostOf(env.DASHBOARD_ORIGIN), hostOf(env.PREVIEW_ORIGIN)].includes(host) ? undefined : host
}

type Address = { publicOrigin?: string | null; publicPath?: string | null; hosts?: { host: string; id?: string | null }[] | null; former?: { host: string }[] | null; ours?: boolean | null }
/** Fills in a shop's address where nobody typed one, and lets it follow the short name for as long as that can change. */
export function withPlatformAddress(address: Address | null | undefined, key: unknown, keyBefore: unknown): Address {
  const now = address ?? {}, host = platformHost(key), before = platformHost(keyBefore)
  const empty = !now.publicOrigin && !now.hosts?.length, followed = before !== undefined && before !== host && now.publicOrigin === `https://${before}`
  return host && (empty || followed) ? { ...now, publicOrigin: `https://${host}`, hosts: [{ host }] } : now
}
/** Every host name in a typed address. The website customers see may be another one than those that reach this app. */
export const typedHosts = (a: Address | null | undefined) => [...new Set([...(a?.hosts ?? []).map((h) => h.host), hostOf(a?.publicOrigin ?? undefined)].filter((h): h is string => Boolean(h)))]

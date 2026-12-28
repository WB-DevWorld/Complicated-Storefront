import type { Storefront } from "@/lib/config"
import { signInPlaces } from "@/lib/door"
import { type Source, searchWords } from "@/settings/measure"

/**
 * What a request says about how somebody came here. It is read, turned into one of a few words and
 * forgotten: no address, browser name or link is kept.
 */
type Head = Pick<Headers, "get">

// "Cubot" is a make of phone. Programs that read pages mostly give their web address.
const PROGRAM = /(?<!cu)bot|crawl|spider|slurp|preview|headless|lighthouse|inspectiontool|externalhit|https?:/i
/** The offline worker says so when it fetches its own copy of a page that was counted already. */
export const COPY = "x-kept-copy"

/** Whether a person asked for this page just now: no program, no copy, nothing fetched ahead, no reload. */
export function isPerson(h: Head) {
  const browser = h.get("user-agent") ?? ""
  return /^(Mozilla|Opera)\//.test(browser) && !PROGRAM.test(browser) && !h.get(COPY) && !/prefetch|prerender/.test(`${h.get("sec-purpose")} ${h.get("purpose")}`) && h.get("cache-control") !== "max-age=0"
}
/** Whether the browser opens a whole page. Older browsers don't say so, but ask for HTML first. */
export const opensPage = (h: Head) => (h.get("sec-fetch-mode") ? h.get("sec-fetch-mode") === "navigate" : (h.get("accept") ?? "").startsWith("text/html"))

export function cameFrom(h: Head) {
  const from = h.get("referer")
  return from && URL.canParse(from) ? new URL(from) : null
}
const inside = (shop: Storefront, from: URL) => from.origin === shop.publicOrigin && (from.pathname === shop.publicPath || from.pathname.startsWith(`${shop.publicPath}/`))

// The first that fits counts, so Gmail and Gemini are not taken for Google's search.
const NAMES: [Source, RegExp][] = [
  ["email", /^(e?mail|webmail|outlook|newsletter)\b|\.android\.gm$/],
  ["ai", /chatgpt|openai|perplexity|claude\.ai|gemini|copilot/],
  ["chat", /whatsapp|\bwa\.me$|telegram|^t\.me$|messenger/],
  ["social", /facebook|instagram|tiktok|twitter|^t\.co$|(^|\.)x\.com$|linkedin|lnkd\.in|youtube|pinterest|reddit|snapchat|threads/],
  ["search", /\b(google|bing|duckduckgo|yahoo|ecosia|yandex|baidu|startpage|qwant)\b|search\.brave/],
]
const named = (name: string) => NAMES.find(([, r]) => r.test(name))?.[0]
const PAID = /^(cpc|ppc|cpm|paid|ads?$|display)/, PAID_LINK = ["gclid", "gbraid", "wbraid", "msclkid", "ttclid"]

/** What brought this visit, or null when it was going on already: from the shop's own page, the payment page or signing in. */
export function sourceOf(shop: Storefront, asked: URLSearchParams, h: Head): Source | null {
  const from = cameFrom(h)
  if (from ? inside(shop, from) : h.get("sec-fetch-site") === "same-origin") return null
  if (from && [...shop.payments.flatMap((p) => p.hosts), ...signInPlaces(shop).map((x) => new URL(x).host)].includes(from.host)) return null
  const medium = (asked.get("utm_medium") ?? "").toLowerCase(), marked = (asked.get("utm_source") ?? "").toLowerCase()
  if (PAID.test(medium) || PAID_LINK.some((k) => asked.has(k))) return "ad"
  if (medium || marked) return named(medium) ?? named(marked) ?? "other"
  if (!from) return "direct"
  const here = new URL(shop.publicOrigin).hostname, there = from.hostname
  if (here === there || here.endsWith(`.${there}`) || there.endsWith(`.${here}`)) return "own"
  return named(there) ?? "other"
}

const MOST_WORDS = 6, MOST_DIGITS = 5
/**
 * What may be kept of a search that found nothing, or null. With an email, a web address, a long number
 * or a whole sentence in it, somebody typed more than a product, so nothing is kept: a name may stand beside it.
 */
export function wordsOf(q: string) {
  const text = q.normalize("NFKC").toLowerCase(), parts = text.split(/\s+/).filter(Boolean)
  if (/@|:\/\/|www\./.test(text) || (text.match(/\p{N}/gu) ?? []).length > MOST_DIGITS || parts.length > MOST_WORDS) return null
  const words = parts.filter((x) => !/\p{N}/u.test(x)).join(" ").replace(/[^\p{L}\p{M}' -]+/gu, " ").replace(/\s+/g, " ").trim()
  return /\p{L}/u.test(words) && searchWords.safeParse(words).success ? words : null
}

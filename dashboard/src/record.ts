import type { Block, Run } from "@/settings/content"

/**
 * Turns what staff typed into the record the shop reads (storefrontSchema in ../src/lib/config.ts),
 * and an existing record into a draft. Every document here was read with locale "all", so a
 * translated field is { en, fr }.
 */
type Doc = Record<string, any>
const list = <T>(rows: Doc[] | null | undefined, of: (row: Doc) => T) => (rows ?? []).map(of)

/** Leaves out what was left empty, so the shop's own defaults apply. An empty list stays a list. */
export function tidy<T>(value: T): T {
  if (Array.isArray(value)) return value.map(tidy) as T
  if (!value || typeof value !== "object") return value
  const kept = Object.entries(value).map(([k, v]) => [k, tidy(v)] as const)
    .filter(([, v]) => v !== null && v !== undefined && v !== "" && !(typeof v === "object" && !Array.isArray(v) && !Object.keys(v as object).length))
  return Object.fromEntries(kept) as T
}

// ---- Written pages ----
type Node = { type: string; children?: Node[]; text?: string; format?: number | string; tag?: string; listType?: string; fields?: { url?: string } }
function runs(nodes: Node[] = [], to?: string): Run[] {
  return nodes.flatMap((n): Run[] => {
    if (n.type === "text") { const f = Number(n.format ?? 0); return n.text ? [tidy({ text: n.text, bold: f & 1 ? true : undefined, italic: f & 2 ? true : undefined, to })] : [] }
    if (n.type === "linebreak") return [{ text: "\n" }]
    if (n.type === "list") return []
    return runs(n.children, n.type === "link" || n.type === "autolink" ? n.fields?.url : to)
  })
}
/** A list inside a list becomes items of the outer one. */
const items = (n: Node): Run[][] => (n.children ?? []).flatMap((li) => [runs(li.children), ...(li.children ?? []).filter((c) => c.type === "list").flatMap(items)]).filter((x) => x.length)
export function blocks(state: { root?: Node } | null | undefined): Block[] {
  return (state?.root?.children ?? []).flatMap((n): Block[] => {
    if (n.type === "list") { const all = items(n); return all.length ? [{ kind: "list", numbered: n.listType === "number", items: all }] : [] }
    const text = runs(n.children)
    if (!text.some((r) => r.text.trim())) return []
    return [n.type === "heading" ? { kind: "heading", level: n.tag === "h3" ? 3 : 2, text } : { kind: "paragraph", text }]
  })
}
const eachLanguage = <T>(value: Record<string, unknown> | null | undefined, of: (v: any) => T) => Object.fromEntries(Object.entries(value ?? {}).map(([l, v]) => [l, of(v)]).filter(([, v]) => !Array.isArray(v) || v.length))

const pageRecord = (p: Doc) => ({ name: p.name, title: p.title, description: p.description, body: eachLanguage(p.body, blocks) })

// ---- The shop ----
export function toRecord(s: Doc, pages: Doc[]) {
  const { look, content, search, address, selling, connection } = s
  const link = (l: Doc) => ({ label: l.label, to: l.to })
  return tidy({
    id: s.key, name: s.name,
    publicOrigin: address.publicOrigin, publicPath: address.publicPath || undefined, hosts: list(address.hosts, (h) => h.host), edgeKeyEnv: address.edgeKeyEnv,
    medusa: { urlEnv: connection.urlEnv, publishableKeyEnv: connection.publishableKeyEnv, salesChannelId: connection.salesChannelId, shipsFrom: selling.shipsFrom, customerKeyEnv: connection.customerKeyEnv },
    redirects: Object.fromEntries(list(search.redirects, (r) => [r.from, r.to])),
    defaultLanguage: selling.defaultLanguage, languages: selling.languages, excludedCountries: selling.excludedCountries, priceCountry: selling.priceCountry, checkoutCountries: selling.checkoutCountries,
    countryLanguages: Object.fromEntries(list(selling.countryLanguages, (c) => [c.country, c.languages])),
    payments: list(selling.payments, (p) => ({ provider: p.provider, label: p.label, hosts: list(p.hosts, (h) => h.host) })), ratesUrl: selling.ratesUrl,
    brand: { primary: look.primary, accent: look.accent, header: look.header, fonts: look.fonts, appName: look.appName, logoUrl: look.logoUrl, tagline: look.tagline, phone: look.phone, whatsapp: look.whatsapp, email: look.email,
      sameAs: list(look.sameAs, (x) => x.url), icons: { "192": look.icons?.small, "512": look.icons?.large, maskable: look.icons?.maskable } },
    seo: { indexedCountries: selling.indexedCountries, catalogueLanguage: selling.catalogueLanguage, about: search.about,
      home: Object.fromEntries(["en", "fr"].map((l) => [l, { title: search.homeTitle?.[l], description: search.homeDescription?.[l] }])) },
    media: { hosts: list(connection.media?.hosts, (h) => h.host), fieldPrefix: connection.media?.fieldPrefix, salesChannelId: connection.media?.salesChannelId, offline: connection.media?.offline ?? true },
    signIn: connection.signIn?.clientId ? { ...connection.signIn } : undefined,
    content: { notice: Object.values(content.notice ?? {}).some(Boolean) ? { text: content.notice, to: content.noticeTo } : undefined, menu: list(content.menu, link), footer: list(content.footer, link), pages: pages.map(pageRecord) },
  }, ) as Doc & { id: string }
}
// The shop's schema wants publicPath, and "" is a real value there: a shop at the top of its own address.
export const complete = (r: ReturnType<typeof toRecord>) => ({ publicPath: "", ...r })

/** What only the platform owner may change, to compare what is public with what is about to be. */
export function ownersPart(r: Doc) {
  const { name, brand, content, redirects, seo, ...rest } = r
  return JSON.stringify({ ...rest, seo: { indexedCountries: seo?.indexedCountries, catalogueLanguage: seo?.catalogueLanguage } })
}

/** An existing record as a draft, in one language. Pages aren't imported: today no file has any. */
export function fromRecord(r: Doc, lang: "en" | "fr") {
  const hosts = (xs: string[] | undefined) => (xs ?? []).map((host) => ({ host }))
  const link = (l: Doc) => ({ label: l.label[lang], to: l.to })
  return {
    key: r.id, name: r.name,
    look: { primary: r.brand.primary, accent: r.brand.accent, header: r.brand.header, fonts: r.brand.fonts, appName: r.brand.appName, logoUrl: r.brand.logoUrl, tagline: r.brand.tagline?.[lang], phone: r.brand.phone, whatsapp: r.brand.whatsapp, email: r.brand.email,
      sameAs: (r.brand.sameAs ?? []).map((url: string) => ({ url })), icons: { small: r.brand.icons?.["192"], large: r.brand.icons?.["512"], maskable: r.brand.icons?.maskable } },
    content: { notice: r.content?.notice?.text[lang], noticeTo: r.content?.notice?.to, menu: (r.content?.menu ?? []).map(link), footer: (r.content?.footer ?? []).map(link) },
    search: { homeTitle: r.seo.home?.[lang]?.title, homeDescription: r.seo.home?.[lang]?.description, about: r.seo.about, redirects: Object.entries(r.redirects ?? {}).map(([from, to]) => ({ from, to })) },
    address: { publicOrigin: r.publicOrigin, publicPath: r.publicPath, hosts: hosts(r.hosts), edgeKeyEnv: r.edgeKeyEnv },
    selling: { defaultLanguage: r.defaultLanguage, languages: r.languages, catalogueLanguage: r.seo.catalogueLanguage, excludedCountries: r.excludedCountries, indexedCountries: r.seo.indexedCountries, priceCountry: r.priceCountry, shipsFrom: r.medusa.shipsFrom, checkoutCountries: r.checkoutCountries,
      countryLanguages: Object.entries(r.countryLanguages ?? {}).map(([country, languages]) => ({ country, languages })), payments: (r.payments ?? []).map((p: Doc) => ({ provider: p.provider, label: p.label[lang], hosts: hosts(p.hosts) })), ratesUrl: r.ratesUrl },
    connection: { ...r.medusa, media: { ...r.media, hosts: hosts(r.media?.hosts) }, signIn: r.signIn },
  }
}

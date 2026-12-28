import type { Block, Run } from "@/settings/content"
import { FOOTER_MENUS, type ShopMenu } from "@/settings/menus"
import { partsDraft } from "./from-file"
import { finished } from "./menu-items"
import { wordsIn } from "@/settings/search"
import type { Area } from "./permissions"
import type { Own } from "./sealed"
import { cellsOf, handleOf, pointsOf } from "./writing"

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

// ---- Pictures ----
/** One shop's pictures by number. It notes which ones the record shows, and which it asked for and didn't find. */
export function pictureBook(docs: Doc[]) {
  const all = new Map(docs.map((d) => [d.id, d])), used = new Set<number>(), lost = new Set<unknown>()
  return { used, lost, find(value: unknown) {
    if (value === null || value === undefined) return undefined
    const id = typeof value === "object" ? (value as Doc).id : value, d = all.get(id)
    if (!d) { lost.add(id); return undefined }
    used.add(d.id)
    return { src: `own:///${d.hash}/${d.width}x${d.height}/${d.slug}.webp`, alt: d.title as Record<string, string> }
  } }
}
type Book = ReturnType<typeof pictureBook>

// ---- Written pages ----
type Node = { type: string; children?: Node[]; text?: string; format?: number | string; tag?: string; listType?: string; fields?: { url?: string; blockType?: string } & Doc; value?: unknown }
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
export function blocks(state: { root?: Node } | null | undefined, book: Book): Block[] {
  return (state?.root?.children ?? []).flatMap((n): Block[] => {
    if (n.type === "list") { const all = items(n); return all.length ? [{ kind: "list", numbered: n.listType === "number", items: all }] : [] }
    if (n.type === "upload") { const p = book.find(n.value); return p ? [tidy({ kind: "picture" as const, ...p })] : [] }
    if (n.type === "block") return madeBlock(n.fields ?? {}, book)
    const text = runs(n.children)
    if (!text.some((r) => r.text.trim())) return []
    return [n.type === "heading" ? { kind: "heading", level: n.tag === "h3" ? 3 : 2, text } : { kind: "paragraph", text }]
  })
}
const typed = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : undefined)
const productsIn = (all: unknown) => [...new Set((Array.isArray(all) ? all : []).map((x) => handleOf(String(x))).filter(Boolean))]
/** Questions, tables, buttons and so on. One that isn't finished is left out, so that a draft can still be looked at; publishing says what it lacks. */
function madeBlock({ blockType: kind, ...b }: Doc, book: Book): Block[] {
  const title = typed(b.title)
  if (kind === "questions") {
    const questions = list(b.questions, (q) => ({ ask: typed(q.ask) ?? "", answer: blocks(q.answer, book).filter((x) => x.kind === "paragraph" || x.kind === "list") })).filter((q) => q.ask && q.answer.length)
    return questions.length ? [tidy({ kind, title, questions })] : []
  }
  if (kind === "table") {
    const [head, ...rows] = cellsOf(b.rows)
    // Not tidied: an empty cell is a cell.
    return head && head.length > 1 && rows.length ? [{ kind, ...(title ? { title } : {}), head, rows }] : []
  }
  if (kind === "products") { const products = productsIn(b.products); return products.length ? [tidy({ kind, title, products })] : [] }
  if (kind === "button") { const label = typed(b.label), to = typed(b.to); return label && to ? [{ kind, label, to }] : [] }
  if (kind === "short") { const points = pointsOf(b.points); return points.length ? [tidy({ kind, title, points })] : [] }
  if (kind === "note") { const text = typed(b.text); return text ? [{ kind, tone: b.tone === "care" ? "care" : "tip", text }] : [] }
  if (kind === "sources") { const sources = list(b.sources, (x) => ({ name: typed(x.name) ?? "", to: typed(x.to) })).filter((x) => x.name); return sources.length ? [tidy({ kind, sources })] : [] }
  if (kind === "quote") { const text = typed(b.text); return text ? [tidy({ kind, text, by: typed(b.by) })] : [] }
  return []
}
const eachLanguage = <T>(value: Record<string, unknown> | null | undefined, of: (v: any) => T) => Object.fromEntries(Object.entries(value ?? {}).map(([l, v]) => [l, of(v)]).filter(([, v]) => !Array.isArray(v) || v.length))

/** What pages and articles share. */
const textRecord = (p: Doc, book: Book) => {
  const picture = book.find(p.share?.picture), former = list(p.former, (x) => x.name).filter(Boolean)
  return { name: p.name, title: p.title, description: p.description, searchTitle: p.searchTitle, share: filled(p.share?.title) || filled(p.share?.description) || picture ? { title: p.share.title, description: p.share.description, picture } : undefined,
    former: former.length ? former : undefined, until: p.until, hidden: p.hidden || undefined, body: eachLanguage(p.body, (x) => blocks(x, book)) }
}
const pageRecord = (p: Doc, book: Book) => ({ ...textRecord(p, book), from: p.from, parts: p.parts?.length ? list(p.parts, (b) => homeRecord(b, book)) : undefined })
const topicRecord = (t: Doc) => ({ name: t.name, title: t.title, description: t.description, searchTitle: t.searchTitle, hidden: t.hidden || undefined })
/** Whether a draft is far enough to be shown: one without a title or a word would keep the shop's whole draft from being looked at. */
export const showable = (p: Doc) => Boolean(p.name) && filled(p.title) && (Boolean(p.parts?.length) || Object.values(p.body ?? {}).some((x: any) => x?.root?.children?.length))
/** Only one with a name and a date: a draft may still miss them, and would keep the shop's whole draft from being shown. */
function articleRecord(a: Doc, book: Book, topics: Doc[], articles: Doc[]) {
  if (!a.name || !a.date) return []
  // A topic or an article that is gone, not public or another shop's is left out.
  const named = (of: Doc[], chosen: unknown) => { const names = list(chosen as Doc[], (x) => of.find((d) => d.id === (typeof x === "object" ? x?.id : x))?.name).filter(Boolean); return names.length ? names : undefined }
  const products = productsIn(a.products)
  return [{ ...textRecord(a, book), picture: book.find(a.picture), author: a.author, date: a.date, updated: a.updated, topics: named(topics, a.topics), related: named(articles, a.related), products: products.length ? products : undefined }]
}
/** Every language a page of this shop can be in, by its record or by its form, where the countries are rows. */
export const spokenIn = (r: Doc): string[] => [...new Set([...(r.languages ?? []), ...Object.values(r.countryLanguages ?? {}).flatMap((x: any) => (Array.isArray(x) ? x : x?.languages ?? []))] as string[])]
const filled = (words: Doc | null | undefined) => Object.values(words ?? {}).some(Boolean)
const bannerRecord = (b: Doc, book: Book) => ({ title: b.title, text: b.text, picture: book.find(b.picture), button: filled(b.label) && b.to ? { label: b.label, to: b.to } : undefined })
/** The parts of the home page. The names of Payload's blocks are the shop's own kinds. */
function homeRecord({ blockType: kind, ...b }: Doc, book: Book) {
  if (kind === "banner") return { kind, ...bannerRecord(b, book) }
  if (kind === "banners") return { kind, banners: list(b.banners, (x) => bannerRecord(x, book)) }
  if (kind === "promises") return { kind, promises: list(b.promises, (p) => ({ icon: p.icon, title: p.title, text: p.text, to: p.to })) }
  if (kind === "words") return { kind, title: b.title, body: eachLanguage(b.body, (x) => blocks(x, book)) }
  return { kind, handle: b.handle, title: b.title }
}

/** Each part is there only once somebody switched it on. A number left empty takes the shop's own. */
function signalsRecord({ sold, viewing, customers, sameDay, place, business, area, google, marks }: Doc) {
  return {
    sold: sold?.on ? { least: sold.least ?? 10, days: Number(sold.days ?? 30) } : undefined,
    viewing: viewing?.on ? { least: viewing.least ?? 3 } : undefined,
    customers: customers?.on ? customers.count : undefined,
    sameDay: sameDay?.on ? { areas: sameDay.areas, before: sameDay.before, days: sameDay.days, to: sameDay.to } : undefined,
    place: place?.on ? { address: place.address, map: place.map, hours: list(place.hours, (h) => ({ days: h.days, from: h.from, to: h.to })) } : undefined,
    area: filled(area) ? area : undefined, google: google?.on ? { url: google.url, rating: google.rating, count: google.count } : undefined, marks: marks?.length ? marks : undefined,
    business: business === false ? false : undefined,
  }
}
const signalsDraft = (x: Doc = {}, lang: "en" | "fr") => ({
  sold: { on: Boolean(x.sold), least: x.sold?.least, days: x.sold && String(x.sold.days ?? 30) }, viewing: { on: Boolean(x.viewing), least: x.viewing?.least }, customers: { on: Boolean(x.customers), count: x.customers },
  sameDay: { on: Boolean(x.sameDay), ...x.sameDay, areas: x.sameDay?.areas?.[lang] }, place: { on: Boolean(x.place), ...x.place }, business: x.business ?? true,
  area: x.area?.[lang], google: { on: Boolean(x.google), ...x.google }, marks: x.marks,
})
/** Nothing when both ways are on everywhere, which is what the shop does by itself. Regions count only while the rider may be paid. */
function deliveryRecord({ order, rider, riderRegions }: Doc = {}) {
  const regions = rider && riderRegions?.length ? riderRegions : undefined
  return order && rider && !regions ? undefined : { ways: [...(order ? ["order"] : []), ...(rider ? ["rider"] : [])], riderRegions: regions }
}

/** The rules for customers of other shops, as the shop reads them. They have a list of their own (visiting.ts). */
export const accessRecord = ({ found, showsOthers, sharedSignIn, visitors }: Record<string, any>) => ({
  found: found === true, showsOthers: showsOthers === true, sharedSignIn: sharedSignIn === true,
  visitors: { join: visitors?.join !== false, buy: visitors?.buy !== false, review: visitors?.review !== false, trade: visitors?.trade !== false },
})

// ---- The shop ----
/** A menu of the shop's own, in the shop's words. */
export const menuRecord = (m: Doc): ShopMenu => ({ place: m.place, on: m.screens, title: tidy(m.title ?? {}), items: m.items ?? [] })
/**
 * All menus of a shop's draft, as if they were public. Two for one place: the one somebody worked on last
 * counts, so that a new menu can be looked at beside the old one. `there`: whether a link leads to something.
 */
export function draftMenus(menus: Doc[], there: (to: string) => boolean): Doc[] {
  const kept: Doc[] = []
  for (const m of [...menus].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))) {
    const items = finished(m.items ?? [], there), meets = (x: Doc) => x.place === m.place && (x.place === "footer" ? x.screens === "all" || m.screens === "all" || x.screens === m.screens : x.screens === m.screens)
    if (items.length && kept.filter(meets).length < (m.place === "footer" ? FOOTER_MENUS : 1)) kept.push({ ...m, items })
  }
  return kept
}
/** The columns at the bottom stand in the order staff gave them. */
const inOrder = (menus: Doc[]) => [...menus].sort((a, b) => (a.order ?? 1) - (b.order ?? 1) || a.id - b.id)

export function toRecord(s: Doc, pages: Doc[], articles: Doc[], book: Book = pictureBook([]), keys: Own = {}, topics: Doc[] = [], menus: Doc[] = []) {
  const { look, content, search, address, selling, connection } = s
  // A sign-in key without a sign-in has nothing to do in the record.
  const itself = connection.signIn?.clientId && !connection.signIn.door, own = itself ? keys : { ...keys, signin: undefined }
  const link = (l: Doc) => ({ label: l.label, to: l.to })
  // Not tidied: a line that staff emptied on purpose is a choice, and must not become the design's own line again.
  const themes = look.themeSettings ? { themeSettings: look.themeSettings } : {}
  return { ...tidy({
    id: s.key, name: s.name,
    publicOrigin: address.publicOrigin, publicPath: address.publicPath || undefined, hosts: list(address.hosts, (h) => h.host), formerHosts: address.former?.length ? list(address.former, (h) => h.host) : undefined, edgeKeyEnv: address.edgeKeyEnv,
    // A key kept here takes the place of a name typed in the form. Without a name, Medusa's address is the one all shops share.
    keys: Object.fromEntries(Object.values(own).flatMap((k) => (k ? [[k.name, k.sealed]] : []))),
    medusa: { urlEnv: connection.urlEnv || "MEDUSA_URL", publishableKeyEnv: own.medusa?.name ?? connection.publishableKeyEnv, salesChannelId: connection.salesChannelId, shipsFrom: selling.shipsFrom, customerKeyEnv: own.customer?.name ?? connection.customerKeyEnv },
    redirects: Object.fromEntries(list(search.redirects, (r) => [r.from, r.to])),
    defaultLanguage: selling.defaultLanguage, languages: selling.languages, excludedCountries: selling.excludedCountries, priceCountry: selling.priceCountry, checkoutCountries: selling.checkoutCountries,
    countryLanguages: Object.fromEntries(list(selling.countryLanguages, (c) => [c.country, c.languages])),
    payments: list(selling.payments, (p) => ({ provider: p.provider, label: p.label, hosts: list(p.hosts, (h) => h.host) })), delivery: deliveryRecord(selling.delivery), ratesUrl: selling.ratesUrl, reviews: selling.reviews ? true : undefined, measure: selling.measure ? true : undefined,
    brand: { primary: look.primary, accent: look.accent, header: look.header, fonts: look.fonts, design: look.design, words: look.words === "cart" ? "cart" : undefined, appName: look.appName, logoUrl: book.find(look.logo)?.src ?? look.logoUrl, icon: book.find(look.icon)?.src, tagline: look.tagline, phone: look.phone, whatsapp: look.whatsapp, email: look.email,
      sameAs: list(look.sameAs, (x) => x.url), icons: { "192": look.icons?.small, "512": look.icons?.large, maskable: look.icons?.maskable } },
    seo: { indexedCountries: selling.indexedCountries, catalogueLanguage: selling.catalogueLanguage, about: search.about, indexNowKey: connection.indexNowKey, returns: selling.returns?.countries?.length ? { ...selling.returns } : undefined,
      lists: list(search.lists, (l) => ({ kind: l.kind, handle: l.handle, title: l.title, description: l.description, intro: l.intro, hidden: l.hidden || undefined })),
      home: Object.fromEntries(["en", "fr"].map((l) => [l, { title: search.homeTitle?.[l], description: search.homeDescription?.[l] }])) },
    media: { hosts: list(connection.media?.hosts, (h) => h.host), fieldPrefix: connection.media?.fieldPrefix, salesChannelId: connection.media?.salesChannelId, offline: connection.media?.offline ?? true },
    signals: signalsRecord(s.signals ?? {}),
    // Left out while it was never on, so that the server's file stays in charge.
    support: s.support?.on ? { answerHours: s.support.answerHours ?? undefined, list: s.support.list ? true : undefined, wanted: s.support.list && s.support.wanted ? true : undefined } : undefined,
    // Left out while there are none, so that the server's file stays in charge.
    search: content.synonyms?.length ? { synonyms: list(content.synonyms, (g) => wordsIn(g.words ?? "")) } : undefined,
    signIn: connection.signIn?.door ? { door: true } : itself ? { ...connection.signIn, door: undefined, privateKeyEnv: own.signin?.name ?? connection.signIn.privateKeyEnv } : undefined,
    newsletter: filled(connection.newsletter) ? { ...connection.newsletter } : undefined,
    // Left out while nothing is set, so that the server's file stays in charge.
    orderEmails: filled(connection.orderEmails) ? { ...connection.orderEmails } : undefined, visitors: filled(connection.visitors) ? { ...connection.visitors } : undefined, discountCodes: selling.discountCodes ? true : undefined,
    referrals: selling.referrals?.on ? { days: selling.referrals.days ?? 30 } : undefined, shareBasket: selling.shareBasket ? true : undefined, buyAgain: selling.buyAgain ? true : undefined, returnRequests: selling.returnRequests ? true : undefined,
    marketplace: connection.marketplace ? true : undefined, quoteRequests: selling.quoteRequests ? true : undefined, buyerDetails: selling.buyerDetails ? true : undefined,
    content: { notice: Object.values(content.notice ?? {}).some(Boolean) ? { text: content.notice, to: content.noticeTo } : undefined, menu: list(content.menu, link), footer: list(content.footer, link), menus: menus.length ? inOrder(menus).map(menuRecord) : undefined, home: list(content.home, (b) => homeRecord(b, book)),
      pictures: list(search.lists, (l) => ({ kind: l.kind, handle: l.handle, picture: book.find(l.picture) })).filter((l) => l.picture), pages: pages.map((p) => pageRecord(p, book)), topics: topics.length ? topics.map(topicRecord) : undefined, articles: articles.flatMap((a) => articleRecord(a, book, topics, articles)) },
  }), ...themes } as Doc & { id: string }
}
// The shop's schema wants publicPath, and "" is a real value there: a shop at the top of its own address.
export const complete = (r: ReturnType<typeof toRecord>): ReturnType<typeof toRecord> => ({ publicPath: "", ...r })

/**
 * A shop's own domains, once they work, take the place of the address the platform owner typed. The
 * addresses it had keep sending visitors on. Without a main one nothing moves: its domains only lead there.
 */
export function withDomains<R extends Doc>(r: R, domains: { host: string; status?: string | null; main?: boolean | null; wasLive?: boolean | null }[]): R {
  const live = domains.filter((d) => d.status === "live").map((d) => d.host).sort(), main = domains.find((d) => d.main && d.status === "live")?.host
  // Proven still, but not working just now: it helps whoever does get through.
  const was = domains.filter((d) => d.wasLive && (d.status === "proven" || d.status === "certificate")).map((d) => d.host).sort()
  const typed: string[] = r.hosts ?? [], had: string[] = r.formerHosts ?? [], hosts = main ? live : typed
  const formerHosts = [...new Set([...had, ...(main ? typed : live), ...was])].filter((h) => !hosts.includes(h))
  if (!main) return live.length || was.length ? { ...r, formerHosts } : r
  // No website in front adds its key on the brand's own domain. With the key's name, the shop would send every visitor round in circles.
  const { edgeKeyEnv: _, ...rest } = r
  return { ...rest, publicOrigin: `https://${main}`, hosts, formerHosts } as unknown as R
}
/** The parts that the brand's owner changes by choosing the main domain, taken out before a comparison. */
export const butAddress = ({ publicOrigin, hosts, formerHosts, edgeKeyEnv, ...rest }: Doc): Doc => rest

/** What only the platform owner may change, to compare what is public with what is about to be. `closed` is no setting of the form: brands.ts says who may. */
export function ownersPart(r: Doc) {
  // Only the owner can change `keys`, and that needs nobody to publish: a new one must not stand in the way of a publisher.
  // `access` has a list and a permission of its own (visiting.ts), and counts without a publish.
  const { name, brand, themeSettings, content, redirects, seo, search, signals, support, closed, keys, access, ...rest } = r
  return JSON.stringify({ ...rest, seo: { indexedCountries: seo?.indexedCountries, catalogueLanguage: seo?.catalogueLanguage, returns: seo?.returns, indexNowKey: seo?.indexNowKey } })
}

/** The rest of the record, by the permission it takes to publish it. Something new in it belongs to the shop's look until it is named here. */
export function areasOf({ name, brand, themeSettings, content = {}, redirects, seo, search: own, signals, support }: Doc): Record<Area, string> {
  const { pages, articles, topics, menu, footer, menus, pictures, ...look } = content, { indexedCountries, catalogueLanguage, returns, indexNowKey, ...search } = seo ?? {}
  return { shop: JSON.stringify([name, brand, themeSettings, signals, support, look, own]), content: JSON.stringify([pages, articles, topics]), menus: JSON.stringify([menu, footer, menus]), search: JSON.stringify([redirects, search, pictures]) }
}

/** An existing record as a draft, in one language. Its menus, pages, articles and topics are drafts of their own beside it (seed.ts). Pictures aren't copied: the dashboard shows only those uploaded to it. */
export function fromRecord(r: Doc, lang: "en" | "fr") {
  const hosts = (xs: string[] | undefined) => (xs ?? []).map((host) => ({ host }))
  const link = (l: Doc) => ({ label: l.label[lang], to: l.to })
  return {
    key: r.id, name: r.name,
    look: { themeSettings: r.themeSettings, primary: r.brand.primary, accent: r.brand.accent, header: r.brand.header, fonts: r.brand.fonts, design: r.brand.design, words: r.brand.words, appName: r.brand.appName, logoUrl: r.brand.logoUrl, tagline: r.brand.tagline?.[lang], phone: r.brand.phone, whatsapp: r.brand.whatsapp, email: r.brand.email,
      sameAs: (r.brand.sameAs ?? []).map((url: string) => ({ url })), icons: { small: r.brand.icons?.["192"], large: r.brand.icons?.["512"], maskable: r.brand.icons?.maskable } },
    content: { notice: r.content?.notice?.text[lang], noticeTo: r.content?.notice?.to, menu: (r.content?.menu ?? []).map(link), footer: (r.content?.footer ?? []).map(link), home: partsDraft(r.content?.home, lang), synonyms: (r.search?.synonyms ?? []).map((g: string[]) => ({ words: g.join(", ") })) },
    search: { homeTitle: r.seo.home?.[lang]?.title, homeDescription: r.seo.home?.[lang]?.description, about: r.seo.about, lists: (r.seo.lists ?? []).map((l: Doc) => ({ kind: l.kind, handle: l.handle, title: l.title?.[lang], description: l.description?.[lang], intro: l.intro?.[lang], hidden: l.hidden })), redirects: Object.entries(r.redirects ?? {}).map(([from, to]) => ({ from, to })) },
    address: { publicOrigin: r.publicOrigin, publicPath: r.publicPath, hosts: hosts(r.hosts), former: hosts(r.formerHosts), edgeKeyEnv: r.edgeKeyEnv },
    selling: { defaultLanguage: r.defaultLanguage, languages: r.languages, catalogueLanguage: r.seo.catalogueLanguage, excludedCountries: r.excludedCountries, indexedCountries: r.seo.indexedCountries, priceCountry: r.priceCountry, shipsFrom: r.medusa.shipsFrom, checkoutCountries: r.checkoutCountries,
      countryLanguages: Object.entries(r.countryLanguages ?? {}).map(([country, languages]) => ({ country, languages })), payments: (r.payments ?? []).map((p: Doc) => ({ provider: p.provider, label: p.label[lang], hosts: hosts(p.hosts) })), ratesUrl: r.ratesUrl, returns: r.seo.returns, delivery: { order: r.delivery?.ways?.includes("order") ?? true, rider: r.delivery?.ways?.includes("rider") ?? true, riderRegions: r.delivery?.riderRegions }, reviews: r.reviews, measure: r.measure, discountCodes: r.discountCodes, referrals: { on: Boolean(r.referrals), days: r.referrals?.days }, shareBasket: r.shareBasket, buyAgain: r.buyAgain, returnRequests: r.returnRequests, quoteRequests: r.quoteRequests, buyerDetails: r.buyerDetails },
    support: { on: Boolean(r.support), answerHours: r.support?.answerHours, list: r.support?.list ?? false, wanted: r.support?.wanted ?? false }, signals: signalsDraft(r.signals, lang),
    connection: { ...r.medusa, indexNowKey: r.seo.indexNowKey, media: { ...r.media, hosts: hosts(r.media?.hosts) }, signIn: r.signIn, newsletter: r.newsletter, orderEmails: r.orderEmails, visitors: r.visitors },
  }
}

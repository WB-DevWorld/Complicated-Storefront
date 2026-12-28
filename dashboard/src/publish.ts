import { createHash, timingSafeEqual } from "node:crypto"
import { isolateObjectProperty, type Payload, type PayloadRequest, type Where as PayloadWhere } from "payload"
import { z } from "zod"
import { parseStorefronts, type Storefront } from "@/lib/config"
import { countryName, countryOpen, languagesFor } from "@/lib/countries"
import { previewCookie, previewId, previewPass } from "@/lib/preview"
import { MOST_ARTICLES } from "@/settings/content"
import { idOf, isOwner, may, refuse, sees } from "./access"
import { platformDomain, serverHosts, typedHosts, under } from "./hosts"
import { shutShops } from "./brands"
import { placeOf, plainWords } from "./names"
import { allHosts, near, publicOf } from "./on-demand"
import { cantPayIn, KeyRefused, regionsIn, storeOf } from "./medusa"
import { type Area, AREAS, READS } from "./permissions"
import { accessRecord, areasOf, butAddress, complete, draftMenus, ownersPart, pictureBook, showable, spokenIn, toRecord, withDomains } from "./record"
import { opensWith } from "./opening"
import { ownKeys } from "./sealed"
import { MARK, unfinished } from "./starts"

/** Everything the shop is told: what is public, and the latest drafts for the preview address. */
type Ask = { payload: Payload; req?: PayloadRequest; draft: boolean; /** One shop, or a list of some. */ shop?: unknown }
export async function records({ payload, req, draft, shop }: Ask) {
  const which = Array.isArray(shop) ? { in: shop } : { equals: shop }
  // Reading writes its own language into the request. Without a copy, the change under way would then be saved in "all".
  // The loader is left out too: it belongs to the request it was made for, and a field that shows another document's name, as in visiting.ts, reads through it.
  if (req) { req = isolateObjectProperty(req, ["locale", "fallbackLocale", "context", "payloadDataLoader"]); req.payloadDataLoader = undefined as never }
  const common = { locale: "all" as const, depth: 0, pagination: false, draft, overrideAccess: true, req }
  const onlyPublic = draft ? [] : [{ _status: { equals: "published" } }]
  const texts = { ...common, where: { and: [...onlyPublic, ...(shop ? [{ shop: which }] : [])] } }
  const [shops, pages, articles, menus, pictures, domains, keys, topics, access] = [
    await payload.find({ collection: "shops", ...common, sort: "key", where: { and: [...onlyPublic, ...(shop ? [{ id: which }] : [])] } }),
    await payload.find({ collection: "pages", ...texts, sort: "name" }),
    await payload.find({ collection: "articles", ...texts, sort: ["-date", "name"] }),
    await payload.find({ collection: "menus", ...texts, sort: "id" }),
    await payload.find({ collection: "pictures", ...common, draft: false, sort: "id", where: shop ? { shop: which } : {} }),
    await payload.find({ collection: "domains", ...common, draft: false, sort: "id", where: { and: [{ status: { in: ["proven", "certificate", "live"] } }, ...(shop ? [{ shop: which }] : [])] } }),
    // They are hidden from every answer to a person. Here they are still locked.
    await payload.find({ collection: "keys", ...common, draft: false, sort: "id", showHiddenFields: true, where: shop ? { shop: which } : {} }),
    await payload.find({ collection: "topics", ...common, draft: false, sort: "name", where: shop ? { shop: which } : {} }),
    await payload.find({ collection: "shop-access", ...common, draft: false, sort: "id", where: shop ? { shop: which } : {} }),
  ]
  // The pages, articles, topics, menus and pictures of a shop are found by its number, so one shop's can't end up in another's record.
  return shops.docs.flatMap((s) => { try { return [one(s)] } catch (error) {
    // A draft that can't be read is its own shop's trouble. What is public, or asked for by itself, still says so.
    if (!draft || shop) throw error
    console.error(JSON.stringify({ event: "draft_not_understood", storefront: s.key, reason: (error as Error).name }))
    return []
  } })
  function one(s: (typeof shops.docs)[number]) {
    const book = pictureBook(pictures.docs.filter((p) => idOf(p.shop) === s.id))
    const mine = <T extends { shop: unknown }>(docs: T[]) => docs.filter((d) => idOf(d.shop) === s.id)
    // Drafts may be more than a shop can show. The newest are enough to look at; publishing says when there are too many.
    const shown = <T extends { shop: unknown }>(docs: T[]) => (draft ? mine(docs).filter(showable) : mine(docs))
    const texts = shown(pages.docs), told = shown(articles.docs).slice(0, draft ? MOST_ARTICLES : undefined), themes = mine(topics.docs)
    const there = (to: string) => { const [, topic, kind, name] = /^\/(?:articles\/(topics)|(pages|articles))\/([^/?#]+)/.exec(to) ?? []; return !name || (topic ? themes : kind === "pages" ? texts : told.filter((a) => a.date)).some((d) => d.name === name || (d as { former?: { name?: string }[] | null }).former?.some((f) => f.name === name)) }
    const typed = complete(toRecord(s, texts, told, book, ownKeys(s.key, mine(keys.docs)), themes, draft ? draftMenus(mine(menus.docs), there) : mine(menus.docs)))
    // Without a line the record says nothing about it, and the shop's own file decides.
    const [rules] = mine(access.docs); if (rules) (typed as Record<string, unknown>).access = accessRecord(rules)
    return { shop: s.id, typed, address: s.address, record: withDomains(typed, mine(domains.docs)), book }
  }
}
/** What is public now, exactly as the shop's servers are told it. */
async function told(payload: Payload) {
  const open = await records({ payload, draft: false }), shut = await shutShops(payload)
  // An address that another shop uses now no longer leads to the shop that had it.
  const used = new Map<string, unknown>()
  for (const { shop, record: r } of open) for (const h of r.hosts as string[]) used.set(`${h}${r.publicPath}`, shop)
  return open.map(({ shop, record }) => {
    const former = record.formerHosts as string[] | undefined
    const r = former ? { ...record, formerHosts: former.filter((h) => (used.get(`${h}${record.publicPath}`) ?? shop) === shop) } : record
    return { shop, record: shut.has(shop) ? { ...r, closed: true } : r }
  })
}
export const openRecords = async (payload: Payload) => (await told(payload)).map((x) => x.record)
export async function published(payload: Payload) {
  // Drafts are never closed: staff can still look at a shop that is closed for customers.
  return { storefronts: await openRecords(payload), drafts: (await records({ payload, draft: true })).map((x) => x.record) }
}

/** One shop's record, as its servers are told it, or as the latest draft. */
export const recordOf = async (payload: Payload, shop: unknown, draft: boolean) => (draft ? await records({ payload, draft, shop }) : await publicOf(payload, [shop]))[0]?.record

/** Each shop's latest draft in the shop's own form, by its number. */
export const drafts = async (payload: Payload) => new Map((await records({ payload, draft: true })).map((x) => [x.shop, x.record]))

const plainly = (error: unknown) => {
  if (!(error instanceof z.ZodError)) return (error as Error).message
  return [...new Set(error.issues.map((i) => [placeOf(i.path.slice(1)), plainWords(i.message)].filter(Boolean).join(": ")))].slice(0, 5).join(". ")
}
/** Before a change: what is public now, for `check` to compare with. */
export async function remember(req: PayloadRequest, shop: unknown) {
  if (req.context.later) return
  const now = shop ? (await records({ payload: req.payload, req, draft: false, shop }))[0] : undefined
  req.context.wasPublic = now?.record
  req.context.wasAt = typedHosts(now?.address)
}
/** Several changes that become public as one: a menu may link to a page that comes out with it. What was public is remembered once, and everything is read together at the end. */
export async function inOne(req: PayloadRequest, shop: unknown, work: () => Promise<void>) {
  await remember(req, shop)
  req.context.later = true
  try { await work() } finally { delete req.context.later }
  await check(req, shop)
}
/**
 * After a change and before it is final: reads what is about to be public the way the shop will.
 * An error here undoes the whole change, because it happens inside the database's transaction.
 * `moves`: only for the buttons of a domain (domains.ts). The brand's owner may then change the address, and still nothing else.
 */
export async function check(req: PayloadRequest, shop: unknown, moves = false) {
  if (req.context.later) return
  if (!shop) return
  const found = (await records({ payload: req.payload, req, draft: false, shop })).find((x) => x.shop === shop), mine = found?.record, before = req.context.wasPublic as typeof mine
  if (!found || !mine) return
  const opens = req.user && !before ? await opensWith(req, shop as number, found.typed) : null
  if (req.user && !before && !opens && !isOwner(req.user)) refuse("The platform owner publishes a shop the first time.")
  if (req.user && before && !isOwner(req.user)) {
    const part = (r: Record<string, any>) => ownersPart(moves ? butAddress(r) : r), was = areasOf(before), now = areasOf(mine)
    if (part(before) !== part(mine)) refuse("This draft also changes addresses, countries, payments, reviews, counting or connections. Only the platform owner can publish it.")
    // A draft holds what everybody saved. Nobody puts out a part that is not theirs to publish.
    const others = (Object.keys(AREAS) as Area[]).filter((a) => was[a] !== now[a] && !may(req.user, shop, `${a}.publish`))
    if (others.length) refuse(`This also changes ${others.map((a) => AREAS[a]).join(" and ")}, which you may not make public. Ask somebody who may.`)
  }
  if (found.book.lost.size) refuse("Not published. A picture in it belongs to another shop, or is gone. Choose it again.", 400)
  // Only what this change makes public: a line that was public before must not stop anybody else.
  const begun = unfinished(mine), had = new Set(before ? unfinished(before) : [])
  if (begun.some((x) => !had.has(x))) refuse(`Not published. “${begun.find((x) => !had.has(x))}” still has lines that begin with ${MARK}. They say what to write there: put your own words in their place, or take them out.`, 400)
  await essentials(req, mine)
  try { parseStorefronts([mine]) } catch (error) { refuse(`Not published. ${plainly(error)}`, 400) }
  // Only a shop that has to do with one of these host names can stand in the way, so thousands of others are not read.
  const beside = await near(req.payload, [...allHosts(mine), ...allHosts(found.typed)], isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]))
  const all = beside.some((id) => id !== shop) ? await records({ payload: req.payload, req, draft: false, shop: [shop, ...beside] }) : [found]
  const others: Storefront[] = all.filter((x) => x.shop !== shop).flatMap((x) => { try { return parseStorefronts([x.record]) } catch { return [] } })
  try { parseStorefronts([...others, mine]) } catch (error) { refuse(`Not published. ${plainly(error)}`, 400) }
  // The address behind a shop's own domain stays that shop's: it goes back there when the domain stops working.
  if (all.some((x) => x.record !== x.typed)) try { parseStorefronts([...all.filter((x) => x.shop !== shop).flatMap((x) => { try { return parseStorefronts([x.typed]) } catch { return [] } }), found.typed]) } catch (error) { refuse(`Not published. ${plainly(error)}`, 400) }
  if (req.user) await ourAddress(req, shop, typedHosts(found.address))
  // Only a country that is new here. One that customers can pay in already is never taken away by a fault in Medusa.
  const added = ((mine.checkoutCountries ?? []) as string[]).filter((c) => !before?.checkoutCountries?.includes(c)), closed = await cantPayIn(mine, added)
  if (closed.length) refuse(`Not published. Medusa offers no way to pay in ${closed.map((c) => countryName(c, "en")).join(", ")}. Add a region with a payment provider there first, or take it out of the countries that may pay.`, 400)
  await opens?.()
}

/** Before a publish: the shop may go back to an address that customers have seen it at. Asked before, because the new version is written before `check`. */
export async function rememberAddress(req: PayloadRequest, shop: unknown, hosts: string[]) {
  const was = (req.context.wasAt ?? []) as string[], again = []
  for (const host of hosts.filter((h) => !was.includes(h))) {
    const { totalDocs } = await req.payload.countVersions({ collection: "shops", overrideAccess: true, req: isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]), where: { and: [{ parent: { equals: shop } }, { "version._status": { equals: "published" } }, { or: [{ "version.address.hosts.host": { equals: host } }, { "version.address.publicOrigin": { in: [`https://${host}`, `http://${host}`] } }] }] } })
    if (totalDocs) again.push(host)
  }
  req.context.wasAt = [...was, ...again]
}

/**
 * Whose address is it? A host name that this shop has not been public with must be the platform's, or
 * proven by the shop under Domains. The platform owner can also say so by hand, once for each publish.
 */
async function ourAddress(req: PayloadRequest, shop: unknown, hosts: string[]) {
  const common = { overrideAccess: true, depth: 0, req: isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]) } as const
  for (const host of hosts) {
    if (serverHosts().has(host) || (req.context.wasAt as string[] | undefined)?.includes(host)) continue
    const [held] = (await req.payload.find({ ...common, collection: "domains", where: { held: { equals: host } }, limit: 1 })).docs
    if (held && idOf(held.shop) !== shop) refuse(`Not published. Another shop has proven that ${host} is its domain.`, 400)
    if (held || under(host, platformDomain()) || (req.context.addressOurs && isOwner(req.user))) continue
    refuse(`Not published. Nobody has shown that ${host} is ours. Prove it under Domains, or tick "I checked that this address is ours" under Address.`, 400)
  }
}

/** What no shop can do without. The key is tried only the first time, so that a fault in Medusa never holds up a public shop. */
async function essentials(req: PayloadRequest, mine: Record<string, any>) {
  if (!mine.publicOrigin || !mine.hosts?.length) refuse("Not published. The shop has no address yet. The platform owner gives it one.", 400)
  const name = mine.medusa.publishableKeyEnv as string | undefined
  if (!name) refuse("Not published. The shop has no Medusa key, so it could show no products. The platform owner puts it in under Keys.", 400)
  const lacks = (mine.payments ?? []).flatMap((p: { label?: Record<string, string> }, i: number) => spokenIn(mine).filter((l) => !p.label?.[l]).map((l) => placeOf([i, l])))
  if (lacks.length) refuse(`Not published. Write the name customers see for each way to pay in every language of the shop. Missing: ${lacks.join("; ")}`, 400)
  if (!req.context.firstTime) return
  if (!mine.keys?.[name!]) { if (serverLacks(mine.id, name!)) refuse(`Not published. The shop's server has no value for ${name}. Put the key in under Keys, or on that server.`, 400); return }
  const store = storeOf(mine)
  if (typeof store !== "string") try { await regionsIn(store) } catch (error) { if (error instanceof KeyRefused) refuse("Not published. Medusa doesn't take this shop's key. Copy it again from Medusa and replace it under Keys.", 400) }
}

/** Whether a page or shop shows this picture, in public or in the latest draft. */
export async function stillShown(req: PayloadRequest, picture: unknown) {
  const doc = await req.payload.findByID({ collection: "pictures", id: picture as number, depth: 0, overrideAccess: true, req: isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]) }), shop = idOf(doc.shop)
  for (const draft of [false, true]) for (const x of await records({ payload: req.payload, req, draft, shop })) if (x.book.used.has(doc.id)) return true
  return false
}

const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }
/** The shop's servers show the shared key. Hashed first, so not even its length can be learned. */
export function fromShop(request: Request) {
  const key = process.env.SETTINGS_KEY, hash = (x: string) => createHash("sha256").update(x).digest("hex")
  return Boolean(key) && same(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${key}`))
}

/** What the shop's servers said the last time they asked. In memory: after a restart they say it again within seconds. */
type Heard = { at?: number; refused: Record<string, string>; holds: Prints; told: Map<string, Prints>; /** Those that load one shop at a time (on-demand.ts). */ servers: Map<string, Server>; /** Shops that staff look at and no such server has yet. */ look: Set<string> }
type Server = { at: number; refused: Record<string, string>; holds: Prints }
/** Of each public record, by the shop's short name, a mark that changes with it. */
type Prints = Record<string, string>
export const heard: Heard = ((globalThis as { __heard?: Heard }).__heard ??= { refused: {}, holds: {}, told: new Map(), servers: new Map(), look: new Set() })
export const printOf = (record: unknown) => createHash("sha256").update(JSON.stringify(record)).digest("base64url")
/** The server names the last answer it used. So this dashboard knows which records it has, and `refused` is about those. */
export function noteTold(tag: string, records: { id: string }[], has: string | null) {
  heard.told.delete(tag); heard.told.set(tag, Object.fromEntries(records.map((r) => [r.id, printOf(r)])))
  if (heard.told.size > 100) heard.told.delete(heard.told.keys().next().value!)
  heard.holds = (has && heard.told.get(has)) || {}
}
/** Every server that still asks: one that has all shops, and those that have some. One that was replaced says nothing any more. */
function askers() {
  const all = [...(heard.at ? [{ at: heard.at, refused: heard.refused, holds: heard.holds, some: false }] : []), ...[...heard.servers.values()].map((s) => ({ ...s, some: true }))], last = Math.max(...all.map((s) => s.at))
  return all.filter((s) => s.at > last - 60_000)
}
/** The shop's server said that it has no value for this name, about the shop or its draft. */
const serverLacks = (shop: string, name: string) => askers().some((s) => [shop, previewId(shop)].some((id) => new RegExp(`\\b${name}\\b`).test(s.refused[id] ?? "")))

/** How a shop stands with customers. "Open" only once every server that has the shop has taken the record that is public now. */
export type Standing = { state: "draft" | "unheard" | "waiting" | "refused" | "closed" | "open"; name: string; say: string }
export function standing(record: { id: string; closed?: boolean } | undefined): Standing {
  if (!record) return { state: "draft", name: "Not published", say: "Customers can't see this shop." }
  const all = askers(), print = printOf(record)
  if (!all.length) return { state: "unheard", name: "Published", say: "The shop's server has not asked for settings since this dashboard started, so nobody can say here whether customers see it." }
  const having = all.filter((s) => !s.some || s.holds[record.id] !== undefined || s.refused[record.id] !== undefined)
  if (!having.length) {
    // The servers take it with their next question, so that whoever looks here again learns more.
    if (heard.look.size < 100) heard.look.add(record.id)
    return { state: "waiting", name: "Published", say: "No customer has opened this shop since the shop's server started. The server takes it now, which takes about 15 seconds." }
  }
  const behind = having.filter((s) => s.holds[record.id] !== print), at = Math.min(...behind.map((s) => s.at))
  if (behind.length) return { state: "waiting", name: "Published", say: Date.now() - at > 60_000 ? "The shop's server has not asked for settings for a while. Customers see what it had before." : "The shop's server has not taken this yet. It takes about 15 seconds." }
  const refused = having.map((s) => s.refused[record.id]).find(Boolean)
  if (refused) return { state: "refused", name: "Published, but the shop's server objects", say: refused }
  return record.closed ? { state: "closed", name: "Closed for now", say: "The shop's server has taken the record. Every page says that the shop is closed." } : { state: "open", name: "Open", say: "The shop's server has taken what is public here." }
}

const HOUR = 3_600_000
/** Good for seven to eight hours. The same within the hour, so a preview beside a form isn't opened again at every save. */
const passFor = (key: string) => previewPass(previewId(key), (Math.floor(Date.now() / HOUR) + 8) * HOUR)
export function previewLink(key: string, tail = "") {
  const origin = process.env.PREVIEW_ORIGIN
  return origin && process.env.SETTINGS_KEY ? `${origin}/${key}${tail}?preview=${passFor(key)}` : null
}

/** The draft of a shop, or of one of its pages, as a customer would see it: in one country, first one where it sells, and in the language of the form. */
type Where = { key?: string | null; selling?: { defaultLanguage?: string | null; languages?: string[] | null; priceCountry?: string | null; checkoutCountries?: string[] | null; indexedCountries?: string[] | null; excludedCountries?: string[] | null; countryLanguages?: { country?: string | null; languages?: string[] | null }[] | null } | null }
/** The countries a shop's own record names, those where it sells first. */
export function shopCountries({ selling: s }: Pick<Where, "selling">) {
  const as = { excludedCountries: s?.excludedCountries ?? [] } as unknown as Storefront
  const open = (list: unknown[]) => [...new Set(list)].filter((c): c is string => typeof c === "string" && countryOpen(as, c)), named = open([...(s?.checkoutCountries ?? []), s?.priceCountry, ...(s?.indexedCountries ?? [])])
  return named.length ? named : open(["gh", "us", "fr"]).slice(0, 1)
}
export function draftLink(shop: Where, locale: string | undefined, tail = "") {
  if (!shop.key) return null
  const { selling: s } = shop, languages = (s?.languages ?? []) as Storefront["languages"]
  const as = { languages, defaultLanguage: (s?.defaultLanguage ?? "en") as Storefront["defaultLanguage"], excludedCountries: s?.excludedCountries ?? [], countryLanguages: Object.fromEntries((s?.countryLanguages ?? []).map((c) => [c.country, c.languages])) } as unknown as Storefront
  const open = [...(s?.checkoutCountries ?? []), s?.priceCountry, ...(s?.indexedCountries ?? []), "gh", "us", "fr"].filter((c): c is string => typeof c === "string" && countryOpen(as, c))
  const country = open.find((c) => languagesFor(as, c).some((l) => l === locale)) ?? open[0]
  if (!country) return previewLink(shop.key)
  const spoken = languagesFor(as, country)
  return previewLink(shop.key, `/${country}/${spoken.find((l) => l === locale) ?? spoken[0]}${tail}`)
}
/**
 * The links below are keys to a shop's draft. Payload makes them from whatever form the browser sends, and asks
 * nobody whether this person may read that shop. So the shop is looked up by its number, and the person's right with it.
 */
async function theirShop(req: PayloadRequest, shop: unknown) {
  if ((typeof shop !== "number" && typeof shop !== "string") || !sees(req.user, shop, READS)) return null
  return await req.payload.findByID({ collection: "shops", id: shop, depth: 0, draft: true, overrideAccess: true, disableErrors: true, req: isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]) }) as Where | null
}
/** `doc`: the form as it stands. Its countries and languages count, its short name doesn't. */
export async function shopLink(req: PayloadRequest, doc: { id?: unknown } & Where, locale: string | undefined) {
  const found = await theirShop(req, doc.id)
  return found ? draftLink({ ...doc, key: found.key }, locale) : null
}
export async function textLink(req: PayloadRequest, kind: "pages" | "articles", doc: { id?: unknown; shop?: unknown; name?: unknown }, locale: string | undefined) {
  const shop = idOf(doc.shop)
  if (!doc.id || !shop || typeof doc.name !== "string" || !doc.name) return null
  const found = await theirShop(req, shop)
  return found ? draftLink(found, locale, `/${kind}/${encodeURIComponent(doc.name)}`) : null
}

/** A menu where it stands: on the home page, or for one beside pages, on the shop's first page or article. */
export async function menuLink(req: PayloadRequest, doc: { id?: unknown; shop?: unknown; place?: unknown }, locale: string | undefined) {
  const shop = idOf(doc.shop)
  if (!doc.id || !shop) return null
  const common = { depth: 0, draft: true, overrideAccess: true, limit: 1, req: isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]) } as const, mine: PayloadWhere = { and: [{ shop: { equals: shop } }, { name: { exists: true } }] }
  const found = await theirShop(req, shop)
  if (!found) return null
  if (doc.place !== "beside") return draftLink(found, locale)
  const [page] = (await req.payload.find({ ...common, collection: "pages", where: mine, sort: "name" })).docs, [article] = page ? [] : (await req.payload.find({ ...common, collection: "articles", where: mine, sort: "-date" })).docs
  return draftLink(found, locale, page ? `/pages/${page.name}` : article ? `/articles/${article.name}` : "")
}

/** The names of the shop's categories, collections and brands. They are Medusa's, so the shop's server knows them, not this one. */
const listsSchema = z.object(Object.fromEntries(["category", "collection", "brand"].map((k) => [k, z.array(z.object({ handle: z.string(), name: z.string(), under: z.boolean().optional() })).max(5000)])) as Record<"category" | "collection" | "brand", z.ZodArray<z.ZodObject<{ handle: z.ZodString; name: z.ZodString; under: z.ZodOptional<z.ZodBoolean> }>>>)
export const listsOf = (key: string) => fromPreview(key, "/lists", listsSchema)
/** Null when the shop's server gives no answer. */
export const productsIn = async (key: string, q: string) => (await fromPreview(key, `/lists?${new URLSearchParams({ products: q })}`, z.object({ products: z.array(z.object({ handle: z.string(), name: z.string() })).max(50) })))?.products ?? null
async function fromPreview<T>(key: string, tail: string, schema: z.ZodType<T>): Promise<T | null> {
  const origin = process.env.PREVIEW_ORIGIN
  if (!origin || !process.env.SETTINGS_KEY) return null
  try {
    const answer = await fetch(`${origin}/${key}${tail}`, { headers: { cookie: `${previewCookie(previewId(key))}=${passFor(key)}` }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000) })
    return answer.ok ? schema.parse(await answer.json()) : null
  } catch { return null }
}
/** Products that fit some words, asked of the draft on the preview address. Null: it didn't answer. */
const suggested = z.object({ products: z.array(z.object({ name: z.string(), href: z.string() })).max(50) })
export async function productsOf(shop: Where, words: string) {
  const link = shop.key ? draftLink(shop, undefined, "/search/suggest") : null
  if (!link) return null
  const at = new URL(link), pass = at.searchParams.get("preview")
  at.search = new URLSearchParams({ q: words }).toString()
  try {
    const answer = await fetch(at, { headers: { cookie: `${previewCookie(previewId(shop.key!))}=${pass}` }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000) })
    // The address in the shop, without the country and language of this look at it.
    return answer.ok ? suggested.parse(await answer.json()).products.flatMap((p) => { const to = /\/products\/[^/?#]+$/.exec(p.href)?.[0]; return to ? [{ name: p.name, to }] : [] }) : null
  } catch { return null }
}

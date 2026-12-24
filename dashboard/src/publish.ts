import { createHash, timingSafeEqual } from "node:crypto"
import { isolateObjectProperty, type Payload, type PayloadRequest } from "payload"
import { z } from "zod"
import { parseStorefronts, type Storefront } from "@/lib/config"
import { countryOpen, languagesFor } from "@/lib/countries"
import { previewCookie, previewId, previewPass } from "@/lib/preview"
import { MOST_ARTICLES } from "@/settings/content"
import { idOf, isOwner, refuse } from "./access"
import { placeOf, plainWords } from "./names"
import { complete, ownersPart, pictureBook, toRecord } from "./record"

/** Everything the shop is told: what is public, and the latest drafts for the preview address. */
type Ask = { payload: Payload; req?: PayloadRequest; draft: boolean; shop?: unknown }
async function records({ payload, req, draft, shop }: Ask) {
  // Reading writes its own language into the request. Without a copy, the change under way would then be saved in "all".
  if (req) req = isolateObjectProperty(req, ["locale", "fallbackLocale", "context"])
  const common = { locale: "all" as const, depth: 0, pagination: false, draft, overrideAccess: true, req }
  const onlyPublic = draft ? [] : [{ _status: { equals: "published" } }]
  const texts = { ...common, where: { and: [...onlyPublic, ...(shop ? [{ shop: { equals: shop } }] : [])] } }
  const [shops, pages, articles, pictures] = [
    await payload.find({ collection: "shops", ...common, sort: "key", where: { and: [...onlyPublic, ...(shop ? [{ id: { equals: shop } }] : [])] } }),
    await payload.find({ collection: "pages", ...texts, sort: "name" }),
    await payload.find({ collection: "articles", ...texts, sort: ["-date", "name"] }),
    await payload.find({ collection: "pictures", ...common, draft: false, sort: "id", where: shop ? { shop: { equals: shop } } : {} }),
  ]
  // The pages, articles and pictures of a shop are found by its number, so one shop's can't end up in another's record.
  return shops.docs.map((s) => {
    const book = pictureBook(pictures.docs.filter((p) => idOf(p.shop) === s.id))
    const mine = <T extends { shop: unknown }>(docs: T[]) => docs.filter((d) => idOf(d.shop) === s.id)
    // Drafts may be more than a shop can show. The newest are enough to look at; publishing says when there are too many.
    return { shop: s.id, record: complete(toRecord(s, mine(pages.docs), mine(articles.docs).slice(0, draft ? MOST_ARTICLES : undefined), book)), book }
  })
}
export async function published(payload: Payload) {
  const [open, drafts] = [await records({ payload, draft: false }), await records({ payload, draft: true })]
  return { storefronts: open.map((x) => x.record), drafts: drafts.map((x) => x.record) }
}

/** Each shop's latest draft in the shop's own form, by its number. */
export const drafts = async (payload: Payload) => new Map((await records({ payload, draft: true })).map((x) => [x.shop, x.record]))

const plainly = (error: unknown) => {
  if (!(error instanceof z.ZodError)) return (error as Error).message
  return error.issues.slice(0, 5).map((i) => [placeOf(i.path.slice(1)), plainWords(i.message)].filter(Boolean).join(": ")).join(". ")
}
/** Before a change: what is public now, for `check` to compare with. */
export async function remember(req: PayloadRequest, shop: unknown) {
  const now = shop ? (await records({ payload: req.payload, req, draft: false, shop }))[0]?.record : undefined
  req.context.wasPublic = now
}
/**
 * After a change and before it is final: reads what is about to be public the way the shop will.
 * An error here undoes the whole change, because it happens inside the database's transaction.
 */
export async function check(req: PayloadRequest, shop: unknown) {
  const all = await records({ payload: req.payload, req, draft: false })
  const found = all.find((x) => x.shop === shop), mine = found?.record, before = req.context.wasPublic as typeof mine
  if (!found || !mine) return
  if (req.user && !isOwner(req.user) && (!before || ownersPart(before) !== ownersPart(mine)))
    refuse(before ? "This draft also changes addresses, countries, payments, reviews, counting or connections. Only the platform owner can publish it." : "The platform owner publishes a shop the first time.")
  if (found.book.lost.size) refuse("Not published. A picture in it belongs to another shop, or is gone. Choose it again.", 400)
  try { parseStorefronts([mine]) } catch (error) { refuse(`Not published. ${plainly(error)}`, 400) }
  const others: Storefront[] = all.filter((x) => x.shop !== shop).flatMap((x) => { try { return parseStorefronts([x.record]) } catch { return [] } })
  try { parseStorefronts([...others, mine]) } catch (error) { refuse(`Not published. ${plainly(error)}`, 400) }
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
type Heard = { at?: number; refused: Record<string, string> }
export const heard = ((globalThis as { __heard?: Heard }).__heard ??= { refused: {} })

const HOUR = 3_600_000
/** Good for seven to eight hours. The same within the hour, so a preview beside a form isn't opened again at every save. */
const passFor = (key: string) => previewPass(previewId(key), (Math.floor(Date.now() / HOUR) + 8) * HOUR)
export function previewLink(key: string, tail = "") {
  const origin = process.env.PREVIEW_ORIGIN
  return origin && process.env.SETTINGS_KEY ? `${origin}/${key}${tail}?preview=${passFor(key)}` : null
}

/** The draft of a shop, or of one of its pages, as a customer would see it: in one country and in the language of the form. */
type Where = { key?: string | null; selling?: { defaultLanguage?: string | null; languages?: string[] | null; priceCountry?: string | null; checkoutCountries?: string[] | null; indexedCountries?: string[] | null; excludedCountries?: string[] | null; countryLanguages?: { country?: string | null; languages?: string[] | null }[] | null } | null }
export function draftLink(shop: Where, locale: string | undefined, tail = "") {
  if (!shop.key) return null
  const { selling: s } = shop, languages = (s?.languages ?? []) as Storefront["languages"]
  const as = { languages, defaultLanguage: (s?.defaultLanguage ?? "en") as Storefront["defaultLanguage"], excludedCountries: s?.excludedCountries ?? [], countryLanguages: Object.fromEntries((s?.countryLanguages ?? []).map((c) => [c.country, c.languages])) } as unknown as Storefront
  const open = [s?.priceCountry, ...(s?.checkoutCountries ?? []), ...(s?.indexedCountries ?? []), "gh", "us", "fr"].filter((c): c is string => typeof c === "string" && countryOpen(as, c))
  const country = open.find((c) => languagesFor(as, c).some((l) => l === locale)) ?? open[0]
  if (!country) return previewLink(shop.key)
  const spoken = languagesFor(as, country)
  return previewLink(shop.key, `/${country}/${spoken.find((l) => l === locale) ?? spoken[0]}${tail}`)
}
export async function textLink(req: PayloadRequest, kind: "pages" | "articles", doc: { id?: unknown; shop?: unknown; name?: unknown }, locale: string | undefined) {
  const shop = idOf(doc.shop)
  if (!doc.id || !shop || typeof doc.name !== "string" || !doc.name) return null
  // The person may see this text, so they may see its shop.
  const found = await req.payload.findByID({ collection: "shops", id: shop, depth: 0, draft: true, overrideAccess: true, disableErrors: true, req: isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]) })
  return found ? draftLink(found as Where, locale, `/${kind}/${doc.name}`) : null
}

/** The names of the shop's categories, collections and brands. They are Medusa's, so the shop's server knows them, not this one. */
const listsSchema = z.object(Object.fromEntries(["category", "collection", "brand"].map((k) => [k, z.array(z.object({ handle: z.string(), name: z.string() })).max(5000)])) as Record<"category" | "collection" | "brand", z.ZodArray<z.ZodObject<{ handle: z.ZodString; name: z.ZodString }>>>)
export async function listsOf(key: string) {
  const origin = process.env.PREVIEW_ORIGIN
  if (!origin || !process.env.SETTINGS_KEY) return null
  try {
    const answer = await fetch(`${origin}/${key}/lists`, { headers: { cookie: `${previewCookie(previewId(key))}=${passFor(key)}` }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000) })
    return answer.ok ? listsSchema.parse(await answer.json()) : null
  } catch { return null }
}

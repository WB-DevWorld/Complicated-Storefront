import { APIError, type CollectionSlug, type Endpoint, type Payload, type PayloadRequest, ValidationError } from "payload"
import { idOf, isOwner, may, refuse, sees, shopsWith } from "./access"
import { editor } from "./from-file"
import { note } from "./history"
import { type Area, EDITS, PUBLISHES } from "./permissions"
import { inOne, recordOf } from "./publish"
import { showable } from "./record"
import { isBegin, PAGES, type PartId, setupLink } from "./setup"
import { MARK, STARTS } from "./starts"
import { atOnce, sent } from "./together"

/** What the pages of the set-up do: src/components/setup.tsx shows it. Each asks again whether this person may. */
type Doc = Record<string, any>
export type Kind = "pages" | "articles" | "menus"
export const KINDS: readonly Kind[] = ["pages", "articles", "menus"]
const ONE: Record<Kind, string> = { pages: "Page", articles: "Article", menus: "Menu" }, AREA: Record<Kind, Area> = { pages: "content", articles: "content", menus: "menus" }

/** Something that customers don't see yet. `at`: when it was last changed, so that nobody publishes what they haven't seen. */
export type Waiting = { kind: Kind; id: number; what: string; name: string; at: string; /** Customers see an older one. */ changed: boolean; /** Why it can't go out as it is. */ unfinished: string | null; may: boolean }
export async function waitingIn(payload: Payload, user: unknown, shop: number): Promise<Waiting[]> {
  const ask = { depth: 0, pagination: false, overrideAccess: false, user: user as never, where: { shop: { equals: shop } }, locale: "all" } as const
  const found = await Promise.all(KINDS.map(async (kind) => {
    const [drafts, now] = await Promise.all([payload.find({ ...ask, collection: kind, draft: true, sort: "name" }), payload.find({ ...ask, collection: kind, draft: false, select: { _status: true } as never })])
    const open = new Set((now.docs as Doc[]).filter((d) => d._status === "published").map((d) => d.id))
    return (drafts.docs as Doc[]).filter((d) => d._status !== "published").map((d): Waiting => {
      const title = Object.values((d.title ?? {}) as Record<string, string>).find(Boolean)
      const unfinished = kind === "menus" ? (d.items?.length ? null : "It has no links yet.") : !showable(d) ? "It has no title, no name or no text yet." : JSON.stringify([d.body, d.parts]).includes(MARK) ? `It still has lines that begin with ${MARK}. Put your own words there.` : kind === "articles" && !d.date ? "It has no date yet." : null
      return { kind, id: d.id, what: ONE[kind], name: (kind === "menus" ? d.name : title ?? d.name) || "Without a name", at: String(d.updatedAt), changed: open.has(d.id), unfinished, may: may(user, shop, `${AREA[kind]}.publish`) }
    })
  }))
  return found.flat()
}

const shopIn = (req: PayloadRequest) => { const id = Number(req.routeParams?.id); return Number.isSafeInteger(id) && id > 0 && sees(req.user, id, EDITS) ? id : refuse("This shop is not one of yours") }
const isDate = (x: unknown): x is string => typeof x === "string" && x.length < 40 && !Number.isNaN(Date.parse(x))
/** An error about one text names it. Payload's own say which fields are wrong, in their words on the form. */
const wrong = (name: string, error: unknown): never => {
  if (error instanceof ValidationError) return refuse(`Not published. ${name}: ${(error.data.errors as { label?: unknown; path: string; message: string }[]).slice(0, 4).map((e) => `${typeof e.label === "string" ? e.label : e.path}: ${e.message}`).join(". ")}`, 400)
  if (error instanceof APIError && error.status < 500) return refuse(error.message.includes(name) ? error.message : `${name}: ${error.message}`, error.status)
  throw error
}
/** Thrown to undo a trial, after everything in it worked. */
class Worked extends Error {}

/**
 * Publishes a shop with the texts somebody chose, all of it or nothing. `trial`: does the same and undoes
 * it, so that the page can say what stands in the way before anybody presses the button.
 */
const publishAll: Endpoint = {
  path: "/:id/publish-all", method: "post",
  handler: async (req) => {
    const id = shopIn(req), body = await sent(req), trial = body.trial === true, chosen = Array.isArray(body.texts) ? body.texts as Doc[] : [], at = body.shop
    if (chosen.length > 500 || !chosen.every((t) => t && KINDS.includes(t.kind) && Number.isSafeInteger(t.id) && isDate(t.at)) || !(at === null || isDate(at))) refuse("Choose what to publish from the list", 400)
    if (!chosen.length && at === null) refuse("Choose at least one thing to publish", 400)
    const stale = "was changed while you were looking at this page. Load it again, and look once more."
    req.context.trial = trial
    const go = async () => {
      const ask = { depth: 0, draft: true, overrideAccess: false, user: req.user, req, disableErrors: true, locale: "all" } as const, publish = { data: { _status: "published" } as never, depth: 0, overrideAccess: false, user: req.user, req } as const
      await inOne(req, id, async () => {
        for (const kind of KINDS) for (const t of chosen.filter((x) => x.kind === kind)) {
          const doc = await req.payload.findByID({ ...ask, collection: kind, id: t.id }) as Doc | null, titles = (kind === "menus" ? {} : doc?.title ?? {}) as Record<string, string>, name = doc ? `“${titles.en || titles.fr || doc.name || "without a name"}”` : ""
          if (!doc || idOf(doc.shop) !== id) return refuse("One of these is not there any more. Load the page again.", 409)
          if (Date.parse(doc.updatedAt) !== Date.parse(t.at)) return refuse(`${name} ${stale}`, 409)
          try { await req.payload.update({ ...publish, collection: kind, id: t.id, locale: titles.fr && !titles.en ? "fr" : "en" }) } catch (error) { wrong(name, error) }
        }
        if (at === null) return
        const shop = await req.payload.findByID({ ...ask, collection: "shops", id }) as Doc | null
        if (!shop || Date.parse(shop.updatedAt) !== Date.parse(at as string)) return refuse(`The shop ${stale}`, 409)
        try { await req.payload.update({ ...publish, collection: "shops", id, locale: shop.selling?.defaultLanguage === "fr" ? "fr" : "en" }) } catch (error) { wrong("The shop", error) }
      })
      if (trial) throw new Worked()
    }
    try { await atOnce(req.payload, go, req, `publish shop ${id}`) } catch (error) { if (!(error instanceof Worked)) throw error }
    return Response.json({ done: !trial }, { headers: { "cache-control": "no-store" } })
  },
}

/** Begins one of the pages a shop needs, or the menu that links them, as a draft. The person goes on in its form. */
const begin: Endpoint = {
  path: "/:id/begin", method: "post",
  handler: async (req) => {
    const id = shopIn(req), { what } = await sent(req)
    if (!isBegin(what)) return refuse("Choose what to begin from the list", 400)
    const record = await recordOf(req.payload, id, true) as Doc | undefined, lang = record?.defaultLanguage === "fr" ? "fr" as const : "en" as const
    const make = async (collection: "pages" | "menus", data: object) => (await req.payload.create({ collection, locale: lang, draft: true, depth: 0, overrideAccess: false, user: req.user, req, data: { shop: id, ...data } as never })).id
    // Pressed twice, or by two people: the second gets what the first one made.
    const made = await atOnce(req.payload, async () => {
      const where = (more: object) => ({ and: [{ shop: { equals: id } }, more] }) as never, find = async (collection: CollectionSlug, more: object) => (await req.payload.find({ collection, where: where(more), draft: true, depth: 0, limit: 100, sort: "id", locale: "all", overrideAccess: false, user: req.user, req })).docs as Doc[]
      if (what !== "links") {
        const [had] = await find("pages", { name: { equals: what } })
        return `/admin/collections/pages/${had?.id ?? await make("pages", { name: what, title: PAGES[what].title[lang], body: editor(STARTS.find((s) => s.id === PAGES[what].start)!.body[lang]) })}?locale=${lang}`
      }
      const pages = (await find("pages", { name: { exists: true } })).filter((p) => p.name && Object.values(p.title ?? {}).some(Boolean)).slice(0, 12)
      if (!pages.length) return refuse("Write a page first. Then there is something to link.", 400)
      const [had] = await find("menus", { place: { equals: "footer" } })
      return `/admin/collections/menus/${had?.id ?? await make("menus", { name: "Links at the bottom", place: "footer", title: { en: "Help", fr: "Aide" }[lang], items: pages.map((p) => ({ label: Object.fromEntries(Object.entries(p.title as Record<string, string>).filter(([, x]) => x)), to: `/pages/${p.name}` })) })}?locale=${lang}`
    }, req, `begin ${id}`)
    return Response.json({ to: made })
  },
}

export const ASKED = "asked to open"
/** Somebody of the brand says that the shop is ready. The platform owner sees it on their first page. */
const askToOpen: Endpoint = {
  path: "/:id/ask-to-open", method: "post",
  handler: async (req) => {
    const id = shopIn(req); await sent(req)
    if (!may(req.user, id, EDITS)) refuse("You may not change this in this shop")
    await atOnce(req.payload, async () => { if (!(await askedFor(req.payload, [id], req)).has(id)) await note(req, { shop: id, what: ASKED, words: "Asked the platform owner to open the shop" }) }, req, `ask ${id}`)
    return Response.json({ done: true })
  },
}
/** For shops that aren't public: who asked last to have it opened, and when. */
export async function askedFor(payload: Payload, shops: number[], req?: PayloadRequest) {
  const { docs } = shops.length ? await payload.find({ collection: "history", where: { and: [{ shop: { in: shops } }, { what: { equals: ASKED } }] }, sort: "createdAt", depth: 0, pagination: false, overrideAccess: true, req }) : { docs: [] }
  return new Map(docs.map((d) => [idOf(d.shop) as number, { who: d.who, at: d.createdAt }]))
}

const slug = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32).replace(/^-+|-+$/g, "")
/** A new shop from a name alone, or from the look of one there is. Everything else follows in the steps. */
export const startShop: Endpoint = {
  path: "/setup/start", method: "post",
  handler: async (req) => {
    if (!isOwner(req.user)) refuse("Only the platform owner makes a shop")
    const { name: typed, like } = await sent(req), name = typeof typed === "string" ? typed.trim() : ""
    if (!name || name.length > 80) refuse("Write the shop's name, with at most 80 letters", 400)
    if (like !== undefined && !Number.isSafeInteger(like)) refuse("Choose the shop from the list", 400)
    const id = await atOnce(req.payload, async () => {
      const base = slug(name) || "shop"; let key = base
      for (let n = 2; (await req.payload.count({ collection: "shops", where: { key: { equals: key } }, overrideAccess: true, req })).totalDocs; n++) key = `${base}-${n}`
      const make = { collection: "shops", locale: "en", draft: true, depth: 0, overrideAccess: false, user: req.user, req, data: { name, key, _status: "draft" } as never } as const
      return (like === undefined ? await req.payload.create(make) : await req.payload.duplicate({ ...make, id: like as number })).id
    }, req, "start a shop")
    return Response.json({ to: setupLink(id, "look" satisfies PartId) })
  },
}
export const setupEndpoints: Endpoint[] = [publishAll, begin, askToOpen]
/** The shops this person can bring forward, whether public or not. */
export const settingUp = (user: unknown) => shopsWith(user, [...EDITS, ...PUBLISHES], true)

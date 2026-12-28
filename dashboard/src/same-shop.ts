import { type CollectionSlug, isolateObjectProperty, type PayloadRequest, traverseFields } from "payload"
import { idOf, refuse } from "./access"
import { blocks, pictureBook } from "./record"

/** Lists whose entries each belong to one shop, and that something else can point to. */
const OWNED = ["pictures", "pages", "articles", "topics"] as const satisfies CollectionSlug[]
type Owned = (typeof OWNED)[number]
type Doc = Record<string, unknown>

/** Everything of a shop that this points to, at any depth, except inside a written text: record.ts looks those up among the shop's own. */
function pointsTo(req: PayloadRequest, slug: CollectionSlug, doc: Doc | undefined) {
  const found = new Map<Owned, Set<number | string>>()
  if (doc) traverseFields({ fields: req.payload.collections[slug].config.fields, ref: doc, fillEmpty: false, callback: ({ field, ref }) => {
    if ((field.type !== "relationship" && field.type !== "upload") || !OWNED.includes(field.relationTo as Owned)) return
    const value = (ref as Doc | undefined)?.[field.name], to = field.relationTo as Owned
    for (const x of Array.isArray(value) ? value : [value]) { const id = idOf(x); if (id !== undefined) found.set(to, (found.get(to) ?? new Set()).add(id)) }
  } })
  return found
}
/**
 * Nothing points to another shop's picture, text or topic, not even a draft. Payload asks this only when something
 * is published, and until then a list sorted by what it points to would tell about the other shop.
 * What stood there before is let through, so that an old mistake doesn't stop today's work: publishing still finds it.
 */
export async function keepsApart(req: PayloadRequest, slug: CollectionSlug, shop: unknown, data: Doc, was: Doc | undefined) {
  if (!req.user) return // The app itself, such as the first import.
  const had = pointsTo(req, slug, was)
  for (const [to, ids] of pointsTo(req, slug, data)) {
    const fresh = [...ids].filter((id) => !had.get(to)?.has(id))
    if (!fresh.length) continue
    const { totalDocs } = shop === undefined ? { totalDocs: 0 } : await req.payload.count({ collection: to, overrideAccess: true, req: isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]), where: { and: [{ id: { in: fresh } }, { shop: { equals: shop } }] } })
    if (totalDocs !== fresh.length) refuse("Not saved. Something chosen here belongs to another shop, or is gone. Choose it again.", 400)
  }
}

/** A text that our own editor could not have written would keep the shop's draft from being shown. */
export function readable(body: unknown) {
  if (!body) return
  try { blocks(body as Parameters<typeof blocks>[0], pictureBook([])) } catch { refuse("Not saved. This text is damaged and can't be read.", 400) }
}

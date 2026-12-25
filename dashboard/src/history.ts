import { type CollectionConfig, isolateObjectProperty, type PayloadRequest } from "payload"
import { type Role, idOf, isOwner, nobody, shopsAs } from "./access"

/**
 * Who did what in which shop. Lines are only ever added: no rule here lets anybody change or delete
 * one, the platform owner included. A line is written in the same step of the database as the change
 * it tells of, so there is never one without the other.
 */
export const History: CollectionConfig = {
  slug: "history",
  labels: { singular: "Line", plural: "Who did what" },
  admin: { useAsTitle: "words", defaultColumns: ["createdAt", "who", "words", "shop"], listSearchableFields: ["words", "who"], group: "Shops", hideAPIURL: true, hidden: ({ user }) => !isOwner(user) && !shopsAs(user, ["owner"]).length, description: "Publishing, closing, staff and invitations. Nobody can change or delete a line." },
  defaultSort: "-createdAt",
  disableDuplicate: true,
  lockDocuments: false,
  access: { create: nobody, update: nobody, delete: nobody, read: ({ req }) => { if (isOwner(req.user)) return true; const mine = shopsAs(req.user, ["owner"]); return mine.length ? { shop: { in: mine } } : false } },
  fields: [
    { name: "words", label: "What happened", type: "text", required: true },
    // As it was then: the line stays readable after the person's own line under Staff is gone.
    { name: "who", type: "text", required: true },
    { name: "shop", type: "relationship", relationTo: "shops", index: true },
    { name: "brand", type: "relationship", relationTo: "brands", index: true },
    { name: "what", label: "Kind", type: "text", required: true, index: true },
  ],
}

type Line = { shop?: unknown; brand?: unknown; /** One short word to filter by, such as "published". */ what: string; /** One plain sentence. Never a key, a link that opens something, or anything about a customer. */ words: string }
/** Writes one line, in the change's own transaction when `req` has one. Who: the person of the request, or the server itself. */
export async function note(req: PayloadRequest, { shop, brand, what, words }: Line) {
  const actor = (req.context?.actor as { name?: string } | undefined) ?? req.user
  // A copy, because writing changes these on the request, and the change under way still needs them.
  const own = isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]), id = idOf(shop)
  if (id && brand === undefined) brand = (await req.payload.find({ collection: "shops", where: { id: { equals: id } }, draft: true, depth: 0, limit: 1, select: { brand: true }, overrideAccess: true, req: own })).docs[0]?.brand
  await req.payload.create({ collection: "history", data: { shop: (id ?? null) as number | null, brand: (idOf(brand) ?? null) as number | null, what: what.slice(0, 40), words: words.slice(0, 300), who: (actor as { name?: string } | null)?.name || "The server" }, depth: 0, overrideAccess: true, req: own })
}

type Doc = Record<string, any>
/** After a shop, page or article became public or stopped being it. Saving a draft writes nothing: the versions keep those. */
export async function notePublic(req: PayloadRequest, doc: Doc, kind: "shop" | "page" | "article", shop: unknown) {
  const open = doc._status === "published"
  if (!open && req.context.draftOnly) return
  const name = kind === "shop" ? "the shop" : `the ${kind} “${doc.name ?? "without a name"}”`
  await note(req, { shop, what: open ? "published" : "unpublished", words: `${req.context.isRestoringVersion ? "Brought back an old version of" : open ? "Published" : "Took back"} ${name}` })
}

export const ROLE: Record<Role, string> = { owner: "brand owner", publisher: "publisher", editor: "editor", orders: "order staff" }
const rolesOf = (doc: Doc | undefined) => {
  const all = new Map<unknown, Set<Role>>()
  for (const s of (doc?.platform ? [] : doc?.shops ?? []) as { shop: unknown; role: Role }[]) { const id = idOf(s.shop); if (id) all.set(id, (all.get(id) ?? new Set()).add(s.role)) }
  return all
}
const said = (roles?: Set<Role>) => [...(roles ?? [])].sort().map((r) => ROLE[r]).join(" and ")
/** One line for each shop where this person's work changed, so that each brand reads only of its own. */
export async function noteStaff(req: PayloadRequest, now?: Doc, before?: Doc) {
  const [is, was] = [rolesOf(now), rolesOf(before)], name = now?.name ?? before?.name, by = req.context.invitedBy ? `, invited by ${req.context.invitedBy}` : ""
  for (const shop of new Set([...is.keys(), ...was.keys()])) {
    const [a, b] = [said(is.get(shop)), said(was.get(shop))]
    if (a !== b) await note(req, { shop, what: "staff", words: a ? `${name} now works here as ${a}${b ? `, before as ${b}` : ""}${by}` : `${name} no longer works here (was ${b})` })
  }
  if (Boolean(now?.platform) !== Boolean(before?.platform)) await note(req, { what: "staff", words: now?.platform ? `${name} is now a platform owner` : `${name} is no longer a platform owner` })
}

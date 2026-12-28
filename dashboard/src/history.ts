import { type CollectionConfig, isolateObjectProperty, type PayloadRequest } from "payload"
import { type Id, idOf, inShopsWith, isOwner, nobody, ownerField } from "./access"
import { lastEnd, madeRoles, roleIn, type Row } from "./rights"
import { dayOf } from "./components/when"

/**
 * Who did what in which shop. Lines are only ever added: no rule here lets anybody change or delete
 * one, the platform owner included. A line is written in the same step of the database as the change
 * it tells of, so there is never one without the other.
 */
export const History: CollectionConfig = {
  slug: "history",
  labels: { singular: "Line", plural: "Who did what" },
  admin: { useAsTitle: "words", defaultColumns: ["createdAt", "who", "words", "shop"], listSearchableFields: ["words", "who"], group: false, hideAPIURL: true, hidden: ({ user }) => !isOwner(user), description: "Of every shop, and what belongs to no shop. One shop's lines, easier to search, are under People and shops. Nobody can change or delete a line." },
  defaultSort: "-createdAt",
  disableDuplicate: true,
  lockDocuments: false,
  access: { create: nobody, update: nobody, delete: nobody, read: inShopsWith("shop", "history.see") },
  fields: [
    { name: "words", label: "What happened", type: "text", required: true },
    // As it was then: the line stays readable after the person's own line under Staff is gone.
    { name: "who", type: "text", required: true },
    // Their number, to find somebody's lines by, also when two people have the same name or one changed theirs. Not for reading: the name is enough.
    { name: "staff", type: "relationship", relationTo: "staff", index: true, access: { read: ownerField }, admin: { hidden: true } },
    { name: "shop", type: "relationship", relationTo: "shops", index: true },
    { name: "brand", type: "relationship", relationTo: "brands", index: true },
    { name: "what", label: "Kind", type: "text", required: true, index: true },
  ],
}

type Line = { shop?: unknown; brand?: unknown; /** One short word to filter by, such as "published". */ what: string; /** One plain sentence. Never a key, a link that opens something, or anything about a customer. */ words: string; /** When it happened, for a line that comes later. */ at?: string }
/** As long as a line may be. */
export const inLine = (words: string) => (words.length > 600 ? `${words.slice(0, 599)}…` : words)
/** Writes one line, in the change's own transaction when `req` has one. Who: the person of the request, or the server itself. */
export async function note(req: PayloadRequest, { shop, brand, what, words, at }: Line) {
  const actor = (req.context?.actor as { name?: string } | undefined) ?? req.user
  // A copy, because writing changes these on the request, and the change under way still needs them.
  const own = isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]), id = idOf(shop)
  if (id && brand === undefined) brand = (await req.payload.find({ collection: "shops", where: { id: { equals: id } }, draft: true, depth: 0, limit: 1, select: { brand: true }, overrideAccess: true, req: own })).docs[0]?.brand
  await req.payload.create({ collection: "history", data: { shop: (id ?? null) as number | null, brand: (idOf(brand) ?? null) as number | null, what: what.slice(0, 40), words: inLine(words), staff: (req.user?.id ?? (actor as { id?: number } | null)?.id ?? null) as number | null, who: (actor as { name?: string } | null)?.name || "The server", ...(at ? { createdAt: at } : {}) }, depth: 0, overrideAccess: true, req: own })
}

type Doc = Record<string, any>
/** After a shop, page, article or menu became public or stopped being it. Saving a draft writes nothing: the versions keep those. */
export async function notePublic(req: PayloadRequest, doc: Doc, kind: "shop" | "page" | "article" | "menu", shop: unknown) {
  const open = doc._status === "published"
  if (!open && req.context.draftOnly) return
  const name = kind === "shop" ? "the shop" : `the ${kind} “${doc.name ?? "without a name"}”`
  await note(req, { shop, what: open ? "published" : "unpublished", words: `${req.context.isRestoringVersion ? "Brought back an old version of" : open ? "Published" : "Took back"} ${name}` })
}

/** A person's work by shop: the names of their roles, and whether they are switched off there. */
async function rolesOf(req: PayloadRequest, doc: Doc | undefined) {
  const rows = (doc?.platform ? [] : doc?.shops ?? []) as Row[], shops = [...new Set(rows.flatMap((r) => idOf(r.shop) ?? []))]
  const made = await madeRoles(req.payload, shops, isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]))
  return new Map<Id, { names: string; off: boolean; until: string | null }>(shops.map((shop) => {
    const here = rows.filter((r) => idOf(r.shop) === shop)
    return [shop, { names: [...new Set(here.map((r) => { const role = roleIn(made, shop, r.role, r.custom); return role?.custom || role?.changed ? `“${role.name}”` : role?.name.toLowerCase() ?? "nothing" }))].sort().join(" and "), off: here.every((r) => r.off), until: lastEnd(here) }]
  }))
}
/** Lines for each shop where this person's work changed, so that each brand reads only of its own. */
export async function noteStaff(req: PayloadRequest, now?: Doc, before?: Doc) {
  const [is, was] = [await rolesOf(req, now), await rolesOf(req, before)], name = now?.name ?? before?.name, by = req.context.invitedBy ? `, invited by ${req.context.invitedBy}` : ""
  if (req.context.invitedBy) (req.context.actor as { id?: unknown }).id = now?.id // They accepted it themselves.
  for (const shop of new Set([...is.keys(), ...was.keys()])) {
    const [a, b] = [is.get(shop), was.get(shop)], line = (words: string) => note(req, { shop, what: "staff", words })
    if (a?.names !== b?.names) await line(a ? `${name} now works here as ${a.names}${b ? `, before as ${b.names}` : ""}${by}` : `${name} no longer works here (was ${b!.names})`)
    if (a && a.off !== (b?.off ?? false)) await line(a.off ? `Switched ${name} off here: no access until switched on again` : `Switched ${name} on again here`)
    if (a && (a.until ?? "") !== (b?.until ?? "")) await line(a.until ? `${name} works here until ${dayOf(a.until)}` : `${name} now works here for good, without a last day`)
  }
  if (Boolean(now?.platform) !== Boolean(before?.platform)) await note(req, { what: "staff", words: now?.platform ? `${name} is now a platform owner` : `${name} is no longer a platform owner` })
}

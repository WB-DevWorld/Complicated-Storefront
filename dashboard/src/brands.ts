import type { CollectionConfig, Endpoint, Payload, PayloadRequest } from "payload"
import { idOf, isOwner, nobody, ownerField, ownerOnly, isStopped, may, refuse, type Id } from "./access"
import { note } from "./history"
import { openingOn, tellBrand } from "./opening"
import { sent, together } from "./together"

/**
 * The company behind one or more shops. A shop without a brand works as it always did.
 * A suspended or closed brand: its shops are published with `closed: true`, and its own people can
 * look but not change anything. The platform owner undoes it by choosing "active" again.
 */
export const STATUS = { draft: "Being set up", active: "Active", suspended: "Suspended: its shops are closed, its staff can only look", closed: "Closed: the brand has left" } as const
const STOPS = ["suspended", "closed"] as const

/** What the shops' brands are, by the shop's number. The newest draft counts, so that saving is enough. */
const brandsOf = async (payload: Payload, brands?: Id[], req?: PayloadRequest) =>
  (await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, overrideAccess: true, req, select: { brand: true }, where: { brand: brands ? { in: brands } : { exists: true } } })).docs.map((s) => ({ shop: s.id as Id, brand: idOf(s.brand)! }))
/** Shops whose brand is suspended or closed. */
export async function stoppedShops(payload: Payload, req?: PayloadRequest): Promise<Id[]> {
  const { docs } = await payload.find({ collection: "brands", depth: 0, pagination: false, overrideAccess: true, req, select: { status: true }, where: { status: { in: [...STOPS] } } })
  return docs.length ? (await brandsOf(payload, docs.map((b) => b.id), req)).map((x) => x.shop) : []
}
/** Shops that are closed now, by the platform or for now by their own brand owner. */
export async function shutShops(payload: Payload): Promise<Map<Id, "brand" | "shop">> {
  const { docs } = await payload.find({ collection: "closings", depth: 0, pagination: false, overrideAccess: true })
  return new Map([...docs.map((c) => [idOf(c.shop)!, "shop"] as const), ...(await stoppedShops(payload)).map((id) => [id, "brand"] as const)])
}
const ownedBy = (user: unknown) => (user as { owns?: Id[] } | null)?.owns ?? []
/** The brands of which this person owns every shop. Somebody who owns one of two shops doesn't speak for the company. */
async function brandsRun(req: PayloadRequest, change = false): Promise<Id[]> {
  const mine = ownedBy(req.user)
  if (!mine.length) return []
  const all = Map.groupBy(await brandsOf(req.payload, undefined, req), (x) => x.brand)
  return [...all].filter(([, shops]) => shops.every((x) => mine.includes(x.shop) && !(change && isStopped(req.user, x.shop)))).map(([brand]) => brand)
}
const theirs = (change: boolean) => async ({ req }: { req: PayloadRequest }) => {
  if (isOwner(req.user)) return true
  const ids = await brandsRun(req, change)
  return ids.length ? { id: { in: ids } } : false
}

const platform = { create: ownerField, update: ownerField }
export const Brands: CollectionConfig = {
  slug: "brands",
  labels: { singular: "Brand", plural: "Brands" },
  admin: { useAsTitle: "name", defaultColumns: ["name", "status", "contactName", "updatedAt"], group: false, hideAPIURL: true, hidden: ({ user }) => !isOwner(user) && !ownedBy(user).length, description: "The companies whose shops run here. Choose a shop's brand in the shop's own form." },
  disableDuplicate: true,
  // Never deleted: a brand that left is "closed", and its history stays.
  access: { create: ownerOnly, read: theirs(false), update: theirs(true), delete: nobody },
  hooks: { afterChange: [async ({ req, doc }) => { await tellBrand(req, doc) }, async ({ req, doc, previousDoc, operation }) => {
    const now = doc.status as keyof typeof STATUS
    if (operation === "create") return note(req, { brand: doc.id, what: "brand", words: `Added the brand ${doc.name}` })
    const words = now !== previousDoc.status ? `The brand ${doc.name} is now ${now === "draft" ? "being set up" : now}`
      : (["contactName", "contactEmail", "contactPhone"] as const).some((f) => (doc[f] ?? "") !== (previousDoc[f] ?? "")) ? `Changed the contact details of ${doc.name}` : null
    if (!words) return
    // A line for each shop, because brand owners read the lines of their shops.
    const shops = await brandsOf(req.payload, [doc.id], req)
    for (const { shop } of shops.length ? shops : [{ shop: undefined }]) await note(req, { shop, brand: doc.id, what: "brand", words })
  }] },
  fields: [
    { name: "name", type: "text", required: true, access: platform },
    { name: "company", label: "Company, as registered", type: "text", access: platform },
    { type: "row", fields: [{ name: "contactName", label: "Who to talk to", type: "text", maxLength: 120 }, { name: "contactEmail", label: "Their email", type: "email" }, { name: "contactPhone", label: "Their phone", type: "text", maxLength: 40 }] },
    { name: "status", type: "select", required: true, index: true, defaultValue: "active", access: platform, options: Object.entries(STATUS).map(([value, label]) => ({ value, label })), admin: { description: "Suspended or closed: within about 15 seconds customers find its shops closed. Choose Active to undo it. Nothing is lost." } },
    { name: "opens", label: "Approved: may open its own shops", type: "checkbox", defaultValue: false, access: { ...platform, read: ownerField }, admin: { condition: (_, __, { user }) => isOwner(user) && openingOn(), description: "Tick it only after you know who this company is. It then opens shops and takes money without asking you." } },
    { name: "country", label: "Its country", type: "text", maxLength: 2, access: { ...platform, read: ownerField }, hooks: { beforeValidate: [({ value }) => (typeof value === "string" ? value.trim().toUpperCase() || null : value)] }, validate: (v: unknown, { siblingData }: { siblingData: { opens?: boolean | null } }) => (!v ? !siblingData.opens || "Say in which country it is registered" : /^[A-Z]{2}$/.test(String(v)) || "Two letters, such as GH"), admin: { condition: (d, _, { user }) => isOwner(user) && Boolean(d.opens), description: "Two letters, such as GH. Its shops sell there first, and it can't be changed after its first shop." } },
    { name: "openers", label: "Who opens its shops", type: "relationship", relationTo: "staff", hasMany: true, access: { ...platform, read: ownerField }, admin: { allowCreate: false, condition: (d, _, { user }) => isOwner(user) && Boolean(d.opens), description: "The easy way is to invite them, under Open a new shop." } },
    { name: "notes", label: "Your own notes", type: "textarea", access: { ...platform, read: ownerField }, admin: { condition: (_, __, { user }) => isOwner(user), description: "Only platform owners see this." } },
  ],
}

/** A line here means "closed for now". Apart from the shop's form, so that closing takes effect at once and never puts somebody's unfinished draft out with it. */
export const Closings: CollectionConfig = {
  slug: "closings", admin: { hidden: true }, lockDocuments: false, access: { create: nobody, read: nobody, update: nobody, delete: nobody },
  fields: [{ name: "shop", type: "relationship", relationTo: "shops", required: true, unique: true }],
}
/** The switch "Close this shop for now". */
export const closing: Endpoint = {
  path: "/:id/closing", method: "post",
  handler: async (req) => {
    const { closed } = await sent(req), shop = Number(req.routeParams?.id)
    if (typeof closed !== "boolean") refuse("Say whether the shop is closed", 400)
    await together(req, async (user) => {
      if (!Number.isSafeInteger(shop) || !may(user, shop, "shop.close")) refuse("You may not close or open this shop. Ask its owner.")
      const where = { shop: { equals: shop } }, { totalDocs } = await req.payload.count({ collection: "closings", where, overrideAccess: true, req })
      if (closed === totalDocs > 0) return
      if (closed) await req.payload.create({ collection: "closings", data: { shop }, overrideAccess: true, req })
      else await req.payload.delete({ collection: "closings", where, overrideAccess: true, req })
      await note(req, { shop, what: closed ? "closed" : "opened", words: closed ? "Closed the shop for now" : "Opened the shop again" })
    })
    return Response.json({ closed })
  },
}

import type { CollectionSlug, FieldAccess, FieldHook, PayloadRequest, Where } from "payload"
import { idOf, isOwner } from "./access"

/** A copy needs a name of its own: "returns" becomes "returns-2", or the next one that is free. */
export const freeName = (collection: CollectionSlug, max: number): FieldHook => async ({ value, data, req, field }) => {
  if (typeof value !== "string" || !value) return value
  const base = value.replace(/-\d{1,3}$/, "").slice(0, max - 4).replace(/-+$/, ""), shop = idOf(data?.shop)
  for (let n = 2; n < 1000; n++) {
    const name = `${base}-${n}`, where: Where = { and: [{ [field.name as string]: { equals: name } }, ...(shop ? [{ shop: { equals: shop } }] : [])] }
    if (!(await req.payload.count({ collection, where, overrideAccess: true })).totalDocs) return name
  }
  return value
}

/** Customers have seen this shop, now or once. */
export const wasPublic = async (req: PayloadRequest, id: number | string) =>
  (await req.payload.countVersions({ collection: "shops", where: { and: [{ parent: { equals: id } }, { "version._status": { equals: "published" } }] }, overrideAccess: true })).totalDocs > 0
/** A shop's short name stays for good once it was public. Before that, the owner can still choose it. */
export const untilPublic: FieldAccess = async ({ req, id }) => req.context.isRestoringVersion === true || (isOwner(req.user) && id !== undefined && !(await wasPublic(req, id)))

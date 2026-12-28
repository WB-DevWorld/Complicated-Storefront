import type { PayloadRequest } from "payload"

/** What staff call a shop. Customers of several shops may see the same name, so staff need one that tells them apart. */
export const staffName = (s: { called?: string | null; name?: string | null }) => s.called?.trim() || s.name || "No name yet"

type Named = { name?: string | null; key?: string | null; called?: string | null }
const own = (s: Named) => `${s.name} (${s.key})`
/**
 * Whatever staff typed stays. Otherwise it follows the shop's name, with the short name behind it when this
 * person sees another shop called the same. A shop they don't see is not given away by this.
 */
export async function calledNow(req: PayloadRequest, data: Named, had?: Named & { id?: number }) {
  const now = { name: data.name ?? had?.name, key: data.key ?? had?.key }, typed = (data.called === undefined ? had?.called : data.called)?.trim()
  if (!now.name) return typed || null
  const followed = !typed || (had && (typed === had.name || typed === own(had)) && typed === had.called?.trim())
  if (!followed) return typed
  // Somebody whose first shop this is sees none yet, and that is no fault.
  const { docs } = await req.payload.find({ collection: "shops", draft: true, depth: 0, limit: 1, select: { key: true }, req, ...(req.user ? { overrideAccess: false, disableErrors: true, user: req.user } : { overrideAccess: true }), where: { and: [{ or: [{ name: { equals: now.name } }, { called: { equals: now.name } }] }, ...(had?.id ? [{ id: { not_equals: had.id } }] : [])] } })
  return docs.length ? own(now) : now.name
}

/** Shops for a list or a choice, each under its name for staff and in that order. */
export const forStaff = <T extends Named>(shops: T[]) => shops.map((s) => ({ ...s, name: staffName(s) })).sort((a, b) => a.name.localeCompare(b.name))

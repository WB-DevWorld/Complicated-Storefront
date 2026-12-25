import type { Payload, PayloadRequest } from "payload"
import { type Id, idOf, isOwner } from "./access"
import { stoppedShops } from "./brands"
import { type Permission, READY, type Role, whole } from "./permissions"

/** One line under "Works in". `role: "custom"` is a role the shop made itself, and `custom` says which. */
export type Row = { id?: string | null; shop: unknown; role: Role | "custom"; custom?: unknown; off?: boolean | null }
type Doc = { id: number; shop: unknown; name: string; base?: string | null; permissions?: unknown[] | null }

/** The roles these shops made or changed themselves. */
export const madeRoles = async (payload: Payload, shops: Id[], req?: PayloadRequest): Promise<Doc[]> =>
  shops.length ? (await payload.find({ collection: "roles", where: { shop: { in: shops } }, sort: "name", depth: 0, pagination: false, overrideAccess: true, req })).docs as Doc[] : []

export type Known = { /** What a line or an invitation names it by. */ role: Role | "custom"; custom: number | null; name: string; may: readonly Permission[]; /** The shop's own version of a ready-made role. */ changed: boolean; id: number | null }
/** What a line's role is and gives in its shop. Null when it names a role that is gone or belongs to another shop: then it gives nothing. */
export function roleIn(made: Doc[], shop: unknown, role: unknown, custom?: unknown): Known | null {
  if (role === "custom") {
    const own = made.find((r) => r.id === idOf(custom) && idOf(r.shop) === idOf(shop) && !r.base)
    return own ? { role, custom: own.id, name: own.name, may: whole(own.permissions ?? []), changed: false, id: own.id } : null
  }
  if (typeof role !== "string" || !Object.hasOwn(READY, role)) return null
  const known = role as Role, own = known === "owner" ? undefined : made.find((r) => r.base === known && idOf(r.shop) === idOf(shop))
  return { role: known, custom: null, name: own?.name ?? READY[known].name, may: own ? whole(own.permissions ?? []) : READY[known].may, changed: Boolean(own), id: own?.id ?? null }
}
/** Every role somebody can be given in this shop: the ready-made ones, as the shop has them, and its own. */
export const rolesFor = (made: Doc[], shop: unknown): Known[] => [
  ...(Object.keys(READY) as Role[]).flatMap((r) => roleIn(made, shop, r) ?? []), ...made.filter((r) => idOf(r.shop) === idOf(shop) && !r.base).flatMap((r) => roleIn(made, shop, "custom", r.id) ?? []),
]

/**
 * The person with what they may do, by shop. Read again at every request, so a changed role, a person
 * who was switched off and a suspended brand all count for the very next click.
 */
export async function withRights<T extends { platform?: boolean | null; shops?: unknown }>(payload: Payload, staff: T, req?: PayloadRequest) {
  const can: Record<string, Permission[]> = {}, owned: Id[] = []
  if (isOwner(staff)) return { ...staff, can, owns: owned, stopped: [] as Id[] }
  const rows = ((staff.shops ?? []) as Row[]).filter((r) => !r.off), made = await madeRoles(payload, [...new Set(rows.flatMap((r) => idOf(r.shop) ?? []))], req)
  for (const row of rows) {
    const shop = idOf(row.shop), role = roleIn(made, row.shop, row.role, row.custom)
    if (shop === undefined || !role) continue
    can[shop] = whole([...(can[shop] ?? []), ...role.may])
    if (role.role === "owner" && !owned.includes(shop)) owned.push(shop)
  }
  return { ...staff, can, owns: owned, stopped: await stoppedShops(payload, req) }
}

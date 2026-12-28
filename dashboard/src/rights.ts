import type { Payload, PayloadRequest } from "payload"
import { type Id, idOf, isOwner } from "./access"
import { stoppedShops } from "./brands"
import { brandsToOpen } from "./opening"
import { type Permission, READY, type Role, whole } from "./permissions"

/** One line under "Works in". `role: "custom"` is a role the shop made itself, and `custom` says which. */
export type Row = { id?: string | null; shop: unknown; role: Role | "custom"; custom?: unknown; off?: boolean | null; /** Until when. Empty: for good. */ until?: string | null }
type Doc = { id: number; shop: unknown; name: string; base?: string | null; /** The role it builds on, as `nameOf` writes it. */ follows?: string | null; /** For a role that builds on another, only what comes on top of that one. */ permissions?: unknown[] | null }

const over = (row: Row) => Boolean(row.until) && Date.parse(row.until!) <= Date.now()
/** Whether a line gives something now: it isn't switched off, and its last day hasn't passed. */
export const works = (row: Row) => !row.off && !over(row)
/** The last of these ends. Null when one has none, so for good. */
export const lastEnd = (rows: Row[]): string | null => (rows.length && rows.every((r) => r.until) ? rows.map((r) => r.until!).reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a)) : null)

const MOST_DAYS = 1100 // three years
/** The end of a day such as 2026-12-31, which still belongs to it. Null for something else, a day that has passed, or one far away. */
export function endOf(day: unknown): string | null {
  const at = typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day) ? new Date(`${day}T23:59:59.999Z`) : null
  return at && at.getTime() > Date.now() && at.getTime() < Date.now() + MOST_DAYS * 86_400_000 && at.toISOString().startsWith(day as string) ? at.toISOString() : null
}

/** One word for a role in its shop: `manager`, or `custom:12` for one the shop made. */
export const nameOf = (r: { role: string; custom?: number | null }) => (r.custom ? `custom:${r.custom}` : r.role)
export function fromName(name: unknown): { role: string; custom?: number } | null {
  const [, own, ready] = typeof name === "string" ? /^(?:custom:([1-9]\d{0,9})|([a-z]{1,20}))$/.exec(name) ?? [] : []
  return own ? { role: "custom", custom: Number(own) } : ready ? { role: ready } : null
}

/** The roles these shops made or changed themselves. */
export const madeRoles = async (payload: Payload, shops: Id[], req?: PayloadRequest): Promise<Doc[]> =>
  shops.length ? (await payload.find({ collection: "roles", where: { shop: { in: shops } }, sort: "name", depth: 0, pagination: false, overrideAccess: true, req })).docs as Doc[] : []

export type Known = { /** What a line or an invitation names it by. */ role: Role | "custom"; custom: number | null; name: string; may: readonly Permission[]; /** The shop's own version of a ready-made role. */ changed: boolean; id: number | null; /** The role it builds on. */ on: { name: string; code: string; may: readonly Permission[] } | null }
/** What a line's role is and gives in its shop. Null when it names a role that is gone or belongs to another shop: then it gives nothing. */
export function roleIn(made: Doc[], shop: unknown, role: unknown, custom?: unknown, seen: readonly number[] = []): Known | null {
  if (role === "custom") {
    const own = made.find((r) => r.id === idOf(custom) && idOf(r.shop) === idOf(shop) && !r.base)
    if (!own || seen.includes(own.id)) return null
    // Read again each time, so whatever changes in the role below counts here at once. One that is gone gives nothing.
    const under = fromName(own.follows), found = under && under.role !== "owner" ? roleIn(made, shop, under.role, under.custom, [...seen, own.id]) : null
    return { role, custom: own.id, name: own.name, may: whole([...(found?.may ?? []), ...(own.permissions ?? [])]), changed: false, id: own.id, on: found && { name: found.name, code: nameOf(found), may: found.may } }
  }
  if (typeof role !== "string" || !Object.hasOwn(READY, role)) return null
  const known = role as Role, own = known === "owner" ? undefined : made.find((r) => r.base === known && idOf(r.shop) === idOf(shop))
  return { role: known, custom: null, name: own?.name ?? READY[known].name, may: own ? whole(own.permissions ?? []) : READY[known].may, changed: Boolean(own), id: own?.id ?? null, on: null }
}
/** Every role somebody can be given in this shop: the ready-made ones, as the shop has them, and its own. */
export const rolesFor = (made: Doc[], shop: unknown): Known[] => [
  ...(Object.keys(READY) as Role[]).flatMap((r) => roleIn(made, shop, r) ?? []), ...made.filter((r) => idOf(r.shop) === idOf(shop) && !r.base).flatMap((r) => roleIn(made, shop, "custom", r.id) ?? []),
]

/** Roles that build on this one, also through another. */
export const above = (made: Doc[], code: string): Doc[] => { const next = made.filter((r) => r.follows === code); return next.flatMap((r) => [r, ...above(made.filter((x) => x !== r), `custom:${r.id}`)]) }

/**
 * The person with what they may do, by shop. Read again at every request, so a changed role, a person
 * who was switched off or whose last day has passed, and a suspended brand all count for the very next click.
 */
export async function withRights<T extends { id?: Id; platform?: boolean | null; shops?: unknown }>(payload: Payload, staff: T, req?: PayloadRequest) {
  const can: Record<string, Permission[]> = {}, owned: Id[] = [], ends: Record<string, string> = {}
  if (isOwner(staff)) return { ...staff, can, owns: owned, ends, stopped: [] as Id[] }
  const rows = ((staff.shops ?? []) as Row[]).filter(works), made = await madeRoles(payload, [...new Set(rows.flatMap((r) => idOf(r.shop) ?? []))], req)
  for (const row of rows) {
    const shop = idOf(row.shop), role = roleIn(made, row.shop, row.role, row.custom)
    if (shop === undefined || !role) continue
    can[shop] = whole([...(can[shop] ?? []), ...role.may])
    if (role.role === "owner" && !owned.includes(shop)) owned.push(shop)
  }
  for (const shop of Object.keys(can)) { const end = lastEnd(rows.filter((r) => String(idOf(r.shop)) === shop)); if (end) ends[shop] = end }
  return { ...staff, can, owns: owned, ends, stopped: await stoppedShops(payload, req), opens: (await brandsToOpen(payload, staff, req)).length > 0 }
}

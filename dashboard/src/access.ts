import { type Access, APIError, type CollectionBeforeOperationHook, type FieldAccess, type PayloadRequest } from "payload"

/**
 * Who may do what. The platform owner may do everything. Other staff work only in the shops they
 * were given: an editor saves drafts, a publisher also makes them public, a brand owner also runs the
 * shop's staff. Nobody but the platform owner touches addresses, countries, payments, sign-in and
 * connections. The whole table: docs/architecture/BRANDS-AND-STAFF.md.
 */
type Id = number | string
/** In one brand's shop. An owner runs it: publishes, adds staff and domains, and sees its orders. "orders" sees only orders. */
export type Role = "owner" | "publisher" | "editor" | "orders"
type Member = { platform?: boolean | null; shops?: { shop: Id | { id: Id }; role: Role }[] | null; /** Shops of a brand that is suspended or closed: only to look at (auth.ts fills it in). */ stopped?: Id[] | null }

export const idOf = (x: unknown): Id | undefined => (x && typeof x === "object" ? (x as { id?: Id }).id : (x as Id | undefined)) ?? undefined
export const isOwner = (user: unknown) => (user as Member | null)?.platform === true
/** The shops whose settings this person may read, or with `publisher` those where they may publish now. Order staff are in neither. */
export const shopsOf = (user: unknown, publisher = false) =>
  publisher ? open(user, shopsAs(user, ["owner", "publisher"])) : shopsAs(user, ["owner", "publisher", "editor"])
/** The shops where this person has one of these roles, also while their brand is suspended. So it says what they may see, never what they may change. */
export const shopsAs = (user: unknown, roles: readonly Role[]) =>
  [...new Set(((user as Member | null)?.shops ?? []).filter((s) => roles.includes(s.role)).flatMap((s) => idOf(s.shop) ?? []))]
/** The platform suspended or closed this shop's brand. Its people can look, and change nothing. */
export const isStopped = (user: unknown, shop: unknown) => !isOwner(user) && ((user as Member | null)?.stopped ?? []).includes(idOf(shop)!)
const open = (user: unknown, ids: Id[]) => ids.filter((id) => !isStopped(user, id))
/** The shops where this person may save drafts now. */
export const editsIn = (user: unknown) => open(user, shopsOf(user))
export const mayEdit = (user: unknown, shop: unknown) => isOwner(user) || editsIn(user).includes(idOf(shop)!)
const has = (user: unknown, shop: unknown, roles: readonly Role[]) => isOwner(user) || shopsAs(user, roles).includes(idOf(shop)!)
/** Runs this shop now: staff, domains, closing it. Not while its brand is suspended. */
export const runs = (user: unknown, shop: unknown) => has(user, shop, ["owner"]) && !isStopped(user, shop)
/** May look at what only a brand owner sees: its staff, its history, its own data to take along. Also while the brand is suspended. */
export const seesAllOf = (user: unknown, shop: unknown) => has(user, shop, ["owner"])
/** May see this shop's orders and customers. */
export const seesOrders = (user: unknown, shop: unknown) => has(user, shop, ["owner", "orders"])
export const mayPublish = (user: unknown, shop: unknown) => isOwner(user) || shopsOf(user, true).includes(idOf(shop)!)

export const ownerOnly: Access = ({ req }) => isOwner(req.user)
export const ownerField: FieldAccess = ({ req }) => isOwner(req.user)
/** Restoring an old version writes every field again, so fields nobody may edit must let that through. The hooks below decide what it may bring back. */
export const restoring: FieldAccess = ({ req }) => req.context.isRestoringVersion === true
export const ownerEdits: FieldAccess = (args) => ownerField(args) || restoring(args)
export const nobody: Access = () => false

/** Limits a rule to the person's shops. `path` is where the shop's number stands. With `publisher` it is a rule for changing. */
export const inMyShops = (path: string, publisher = false): Access => ({ req }) => limit(req.user, path, shopsOf(req.user, publisher))
const limit = (user: unknown, path: string, ids: Id[]) => isOwner(user) || (ids.length ? { [path]: { in: ids } } : false)
/** Payload asks with the new status, so the Publish button is hidden from editors too. */
export const changeIn = (path: string): Access => ({ req, data }) => limit(req.user, path, data?._status === "published" ? shopsOf(req.user, true) : editsIn(req.user))

export const STOPPED = "The platform has suspended this brand. You can look at everything, but not change it. Ask the platform owner."
export function refuse(message: string, status = 403): never { throw new APIError(message, status, undefined, true) }

/**
 * Anything that isn't a draft save changes what customers see: publishing, unpublishing, and
 * restoring an old version. The rules above can't tell an unpublish from a draft, so this does.
 */
export const noteDraft: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  // Payload leaves the language empty when a request names none, and then saves translated words without one.
  req.locale ??= "en"
  if (["create", "update", "restoreVersion"].includes(operation)) req.context.draftOnly = (args as { draft?: boolean }).draft === true || operation === "create"
}
export function guardPublic(req: PayloadRequest, shop: unknown, status: unknown) {
  if (!req.user) return // The app itself, such as the first import. Requests without a person never get this far.
  if (isStopped(req.user, shop)) refuse(STOPPED)
  if ((status === "published" || !req.context.draftOnly) && !mayPublish(req.user, shop)) refuse("You can save drafts for this shop, but not publish or unpublish. Ask the platform owner.")
}

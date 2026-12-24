import { type Access, APIError, type CollectionBeforeOperationHook, type FieldAccess, type PayloadRequest } from "payload"

/**
 * Who may do what. The platform owner may do everything. Other staff work only in the shops they
 * were given: an editor saves drafts, a publisher also makes them public. Nobody but the owner
 * touches addresses, countries, payments, sign-in and connections.
 */
type Id = number | string
type Member = { platform?: boolean | null; shops?: { shop: Id | { id: Id }; role: "editor" | "publisher" }[] | null }

export const idOf = (x: unknown): Id | undefined => (x && typeof x === "object" ? (x as { id?: Id }).id : (x as Id | undefined)) ?? undefined
export const isOwner = (user: unknown) => (user as Member | null)?.platform === true
export const shopsOf = (user: unknown, publisher = false) =>
  ((user as Member | null)?.shops ?? []).filter((s) => !publisher || s.role === "publisher").flatMap((s) => idOf(s.shop) ?? [])
export const mayPublish = (user: unknown, shop: unknown) => isOwner(user) || shopsOf(user, true).includes(idOf(shop)!)

export const ownerOnly: Access = ({ req }) => isOwner(req.user)
export const ownerField: FieldAccess = ({ req }) => isOwner(req.user)
/** Restoring an old version writes every field again, so fields nobody may edit must let that through. The hooks below decide what it may bring back. */
export const restoring: FieldAccess = ({ req }) => req.context.isRestoringVersion === true
export const ownerEdits: FieldAccess = (args) => ownerField(args) || restoring(args)
export const nobody: Access = () => false

/** Limits a rule to the person's shops. `path` is where the shop's number stands. */
export const inMyShops = (path: string, publisher = false): Access => ({ req }) => {
  if (isOwner(req.user)) return true
  const ids = shopsOf(req.user, publisher)
  return ids.length ? { [path]: { in: ids } } : false
}
/** Payload asks with the new status, so the Publish button is hidden from editors too. */
export const changeIn = (path: string): Access => (args) => inMyShops(path, args.data?._status === "published")(args)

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
  if ((status === "published" || !req.context.draftOnly) && !mayPublish(req.user, shop)) refuse("You can save drafts for this shop, but not publish or unpublish. Ask the platform owner.")
}

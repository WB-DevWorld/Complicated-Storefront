import { type Access, APIError, type CollectionBeforeOperationHook, type FieldAccess, type PayloadRequest } from "payload"
import type { Area, Permission } from "./permissions"

/**
 * Who may do what, asked on the server at every step. The platform owner may do everything. Everybody
 * else has permissions in the shops they were given, and none anywhere else. rights.ts reads them
 * from the database for each request; what each one means stands in permissions.ts. Nobody but the
 * platform owner touches addresses, countries, payments and connections.
 * The whole table: docs/architecture/BRANDS-AND-STAFF.md.
 */
export type Id = number | string
type Member = { platform?: boolean | null
  /** By the shop's number: what this person may do there. Without it a person may do nothing, so a check that forgot to ask refuses. */
  can?: Record<string, readonly Permission[]>
  /** The shops they own. */
  owns?: Id[]
  /** Shops where their own work ends on a day, and when. */
  ends?: Record<string, string>
  /** Shops of a brand that is suspended or closed: only to look at. */
  stopped?: Id[]
  /** Works for an approved company, and opens its shops. */
  opens?: boolean }
type Asked = Permission | readonly Permission[]

export const idOf = (x: unknown): Id | undefined => (x && typeof x === "object" ? (x as { id?: Id }).id : (x as Id | undefined)) ?? undefined
export const isOwner = (user: unknown) => (user as Member | null)?.platform === true
/** The platform suspended or closed this shop's brand. Its people can look, and change nothing. */
export const isStopped = (user: unknown, shop: unknown) => !isOwner(user) && ((user as Member | null)?.stopped ?? []).includes(idOf(shop)!)
const rightsIn = (user: unknown, shop: Id | undefined): readonly Permission[] => { const can = (user as Member | null)?.can; return shop !== undefined && can && Object.hasOwn(can, shop) ? can[shop]! : [] }
const any = (has: readonly Permission[], asked: Asked) => (typeof asked === "string" ? [asked] : asked).some((p) => has.includes(p))

/** May look: also while the brand is suspended. With a list, one of them is enough. */
export const sees = (user: unknown, shop: unknown, asked: Asked) => isOwner(user) || any(rightsIn(user, idOf(shop)), asked)
/** May do it now. */
export const may = (user: unknown, shop: unknown, asked: Asked) => isOwner(user) || (!isStopped(user, shop) && any(rightsIn(user, idOf(shop)), asked))
/** Whether this person may do all that is on the list there. So nobody gives, or takes away, more than they have. */
export const covers = (user: unknown, shop: unknown, list: readonly Permission[]) => isOwner(user) || (!isStopped(user, shop) && list.every((p) => rightsIn(user, idOf(shop)).includes(p)))
/** When this person's own work in this shop ends. Null: it doesn't. */
export const endsIn = (user: unknown, shop: unknown): string | null => { const ends = isOwner(user) ? undefined : (user as Member | null)?.ends, id = idOf(shop); return id !== undefined && ends && Object.hasOwn(ends, id) ? ends[id]! : null }
/** Owns this shop, or the whole platform. Asked only where a permission is not enough: owners and what belongs to the company. */
export const owns = (user: unknown, shop: unknown) => isOwner(user) || ((user as Member | null)?.owns ?? []).includes(idOf(shop)!)
export const ownsSome = (user: unknown) => isOwner(user) || Boolean((user as Member | null)?.owns?.length)
/** Whether to show the way there. brandsToOpen() in opening.ts decides for which company. */
export const opensShops = (user: unknown) => isOwner(user) || (user as Member | null)?.opens === true
/** The numbers of the shops where this person has one of these, for a list or a first choice. Empty for the platform owner, who needs no list. */
export const shopsWith = (user: unknown, asked: Asked, now = false): Id[] =>
  Object.entries((user as Member | null)?.can ?? {}).filter(([, has]) => any(has, asked)).map(([id]) => Number(id)).filter((id) => !now || !isStopped(user, id))
/** Somebody with one shop doesn't have to choose it. */
export const onlyShopWith = (asked: Asked) => ({ user }: { user: unknown }) => { const mine = shopsWith(user, asked, true); return mine.length === 1 ? mine[0] : undefined }
export const somewhere = (user: unknown, asked: Asked) => isOwner(user) || shopsWith(user, asked).length > 0

export const ownerOnly: Access = ({ req }) => isOwner(req.user)
export const ownerField: FieldAccess = ({ req }) => isOwner(req.user)
/** Restoring an old version writes every field again, so fields nobody may edit must let that through. The hooks decide what it may bring back. */
export const restoring: FieldAccess = ({ req }) => req.context.isRestoringVersion === true
export const ownerEdits: FieldAccess = (args) => ownerField(args) || restoring(args)
export const nobody: Access = () => false

const limit = (user: unknown, path: string, asked: Asked, now: boolean) => { if (isOwner(user)) return true; const ids = shopsWith(user, asked, now); return ids.length ? { [path]: { in: ids } } : false }
/** A rule: only in shops where the person has one of these. `path` is where the shop's number stands. With `now` it is a rule for changing. */
export const inShopsWith = (path: string, asked: Asked, now = false): Access => ({ req }) => limit(req.user, path, asked, now)
/** For a change that can be a draft or public. Payload asks with the new status, so the Publish button is hidden from whoever may not. */
export const changeIn = (path: string, ...areas: Area[]): Access => ({ req, data }) => limit(req.user, path, areas.map((a) => `${a}.${data?._status === "published" ? "publish" : "edit"}` as const), true)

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
export const goesPublic = (req: PayloadRequest, status: unknown) => status === "published" || !req.context.draftOnly
/** `areas`: publishing one of them is enough here. Whoever calls it with two checks each part by itself. */
export function guardPublic(req: PayloadRequest, shop: unknown, status: unknown, ...areas: Area[]) {
  if (!req.user) return // The app itself, such as the first import. Requests without a person never get this far.
  if (isStopped(req.user, shop)) refuse(STOPPED)
  if (goesPublic(req, status) && !may(req.user, shop, areas.map((a) => `${a}.publish` as const))) refuse("You can save drafts for this shop, but not publish or unpublish. Ask somebody who runs the shop.")
}

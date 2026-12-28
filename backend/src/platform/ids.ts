import { randomUUID } from "node:crypto"
import { z } from "zod"

/**
 * The lasting ids of the platform (docs/architecture/STORES-AND-SELLERS.md). The first letters say what an id is of, so that one
 * can't pass for another, neither here nor in Medusa or ERPNext. Then comes a UUID. An
 * id never changes, is never used again and says nothing about the business.
 */
declare const of: unique symbol
export type Id<K extends string> = string & { readonly [of]: K }
/** A company or a trader. */
export type BusinessId = Id<"business">
/** A shop of one business. */
export type StoreId = Id<"store">
/** The right of one business to sell in one store. */
export type PlaceId = Id<"place">
/**
 * For whom something is done, and so which rows it reaches: those of a business, narrowed to one of its stores or to
 * one seller place where that is all the person may see. A store's owner also reaches what sellers share with the store.
 */
export type Whom = { business: BusinessId; store?: StoreId; place?: PlaceId }

/** For an area's own ids: three letters that no other area uses. The list of them is in STORES-AND-SELLERS.md. */
export const newId = (start: string) => `${start}_${randomUUID()}`
/** What an id with these first letters looks like, for a body or an address. Postgres checks the same (migrations/platform/0003_ids.sql). */
export const idShape = <T extends string>(start: string) => z.string().regex(new RegExp(`^${start}_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)) as unknown as z.ZodType<T, string>

export const businessId = idShape<BusinessId>("biz"), storeId = idShape<StoreId>("sto"), placeId = idShape<PlaceId>("plc")
export const newBusinessId = () => newId("biz") as BusinessId, newStoreId = () => newId("sto") as StoreId, newPlaceId = () => newId("plc") as PlaceId

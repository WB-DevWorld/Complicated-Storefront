import { z } from "zod"
import { idShape } from "../platform/index.js"

/** What the dashboard sends. Boxes are longer here than allowed, so that people read why in the service's own words. */
export const shop = z.string().regex(/^[a-z0-9-]+$/).max(100), id = idShape("app"), box = z.string().max(20_000)
/** Staff, as the dashboard knows them. `account`: AccessLobby's number. `platform`: a platform owner, who can overrule the store. */
export const staff = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300), account: z.string().min(1).max(100), platform: z.boolean() })
/** Somebody who sells, by AccessLobby's number. The dashboard read it from their own session. */
export const seller = z.strictObject({ id: z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/), name: z.string().min(1).max(300) })
export type Staff = z.infer<typeof staff>
export type Seller = z.infer<typeof seller>

export const DETAILS = ["name", "company", "registration", "tax", "country", "address", "contact", "email", "phone", "goods"] as const
export type Detail = (typeof DETAILS)[number]
const number = z.number().nullish()
export const forStore = {
  which: z.strictObject({ shops: z.array(shop).max(1000) }),
  shop: z.strictObject({ shop }),
  one: z.strictObject({ shop, id }),
  settings: z.strictObject({ shop, person: staff, open: z.boolean().optional(), checked_by: z.enum(["store", "platform"]).optional(), judged_by: z.enum(["store", "platform"]).optional(), trial: z.boolean().optional(), new_days: number, new_offers: number, new_orders: number, payout_days: number, new_payout_days: number, commission: number }),
  terms: z.strictObject({ shop, person: staff, words: z.string().max(200_000), lawyer: z.boolean(), days: z.number().nullish() }),
  invite: z.strictObject({ shop, person: staff, note: box.nullish() }),
  withdraw: z.strictObject({ shop, person: staff, invitation: z.int().positive() }),
  decide: z.strictObject({ shop, person: staff, id, do: z.enum(["approve", "return", "refuse", "suspend", "resume", "close"]), reason: box.nullish() }),
  limits: z.strictObject({ shop, person: staff, id, limits: z.enum(["lifted", "kept"]).nullable() }),
  taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(1000) }),
}
export const forSeller = {
  person: z.strictObject({ person: seller }),
  look: z.strictObject({ token: z.string().max(200) }),
  accept: z.strictObject({ person: seller, token: z.string().max(200) }),
  one: z.strictObject({ person: seller, id }),
  save: z.strictObject({ person: seller, id, details: z.strictObject(Object.fromEntries(DETAILS.map((d) => [d, box.nullish()])) as Record<Detail, z.ZodOptional<z.ZodNullable<z.ZodString>>>) }),
  agree: z.strictObject({ person: seller, id, terms: z.int().positive() }),
  send: z.strictObject({ person: seller, id, offer: z.strictObject({ commission: z.int(), payout_days: z.int(), new_payout_days: z.int(), new_days: z.int() }) }),
  act: z.strictObject({ person: seller, id, do: z.enum(["pause", "resume", "leave"]) }),
  invite: z.strictObject({ person: seller, id, note: box.nullish() }),
  withdraw: z.strictObject({ person: seller, id, invitation: z.int().positive() }),
  remove: z.strictObject({ person: seller, id, who: z.string().max(100) }),
}

import { z } from "zod"
import { idShape, placeId } from "../platform/index.js"

/** What the dashboard sends. Boxes are longer here than allowed, so that people read why in the service's own words. */
export const shop = z.string().regex(/^[a-z0-9-]+$/).max(100), id = idShape("app"), box = z.string().max(20_000)
/** Staff, as the dashboard knows them. `account`: AccessLobby's number. `platform`: a platform owner, who can overrule the store. */
export const staff = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300), account: z.string().min(1).max(100), platform: z.boolean() })
/** Somebody who sells, by AccessLobby's number. The dashboard read it from their own session. */
export const seller = z.strictObject({ id: z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/), name: z.string().min(1).max(300) })
export type Staff = z.infer<typeof staff>
export type Seller = z.infer<typeof seller>

export const DETAILS = ["name", "company", "registration", "tax", "country", "address", "contact", "email", "phone", "lang", "goods"] as const
export type Detail = (typeof DETAILS)[number]
const number = z.number().nullish(), dispute = idShape("dsp"), rating = idShape("rat"), part = idShape("prt"), picture = idShape("pic"), data = z.base64().min(1).max(4_000_000), minor = z.int().min(0).max(1e12)
export const forStore = {
  which: z.strictObject({ shops: z.array(shop).max(1000) }),
  shop: z.strictObject({ shop }),
  one: z.strictObject({ shop, id }),
  settings: z.strictObject({ shop, person: staff, open: z.boolean().optional(), checked_by: z.enum(["store", "platform"]).optional(), judged_by: z.enum(["store", "platform"]).optional(), trial: z.boolean().optional(), emails: z.boolean().optional(), store_inbox: box.optional(), platform_inbox: box.optional(), new_days: number, new_offers: number, new_orders: number, payout_days: number, new_payout_days: number, commission: number, dispute_days: number, answer_days: number, appeal_days: number }),
  terms: z.strictObject({ shop, person: staff, words: z.string().max(200_000), lawyer: z.boolean(), days: z.number().nullish() }),
  invite: z.strictObject({ shop, person: staff, note: box.nullish() }),
  withdraw: z.strictObject({ shop, person: staff, invitation: z.int().positive() }),
  decide: z.strictObject({ shop, person: staff, id, do: z.enum(["approve", "return", "refuse", "suspend", "resume", "close"]), reason: box.nullish() }),
  limits: z.strictObject({ shop, person: staff, id, limits: z.enum(["lifted", "kept"]).nullable() }),
  dispute: z.strictObject({ shop, id: dispute }),
  judge: z.strictObject({ shop, person: staff, id: dispute, amount: minor, reason: box }),
  say: z.strictObject({ shop, person: staff, id: dispute, words: box }),
  letter: z.strictObject({ shop, person: staff, id: dispute, key: z.string().max(200), do: z.enum(["again", "told"]) }),
  picture: z.strictObject({ shop, id: dispute, picture }),
  drop: z.strictObject({ shop, person: staff, id: dispute, picture }),
  /** With a reason the text is refused, without one everybody can read it. */
  read: z.strictObject({ shop, person: staff, id: rating, what: z.enum(["words", "reply"]), text: box, reason: z.enum(["off-topic", "insult", "private", "advert", "fake", "unlawful"]).nullish() }),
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
  dispute: z.strictObject({ person: seller, id, dispute }),
  add: z.strictObject({ person: seller, id, dispute, data }),
  picture: z.strictObject({ person: seller, id, dispute, picture }),
  answer: z.strictObject({ person: seller, id, dispute, do: z.enum(["say", "offer", "accept", "appeal"]), words: box.nullish(), amount: minor.nullish() }),
  reply: z.strictObject({ person: seller, id, rating, words: box.nullable() }),
}
/** `email`: the confirmed one of whoever is signed in at the shop. */
const customer = { shop, email: z.email().max(254) }
export const forCustomer = {
  order: z.strictObject({ ...customer, order: z.string().regex(/^[\w-]{1,100}$/) }),
  open: z.strictObject({ ...customer, part, about: z.enum(["late", "different", "damaged", "other"]), words: box, amount: minor.min(1).nullish(), country: z.string().regex(/^[a-z]{2}$/), lang: z.enum(["en", "fr"]) }),
  act: z.strictObject({ ...customer, dispute, do: z.enum(["say", "accept", "withdraw", "appeal"]), words: box.nullish(), amount: minor.nullish() }),
  add: z.strictObject({ ...customer, dispute, data }),
  picture: z.strictObject({ ...customer, dispute, picture }),
  rate: z.strictObject({ ...customer, part, stars: z.int().min(1).max(5), words: box.nullish() }),
  unrate: z.strictObject({ ...customer, part }),
  ratings: z.strictObject({ shop, place: placeId, page: z.int().min(1).max(10_000).default(1) }),
}

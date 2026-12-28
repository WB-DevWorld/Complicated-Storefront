import { z } from "zod"

/**
 * The way from a visit to an order, as totals of a day. This is all the shop tells the dashboard
 * about it, at SETTINGS_URL/totals. There is no field for a person, an address, a basket or a time
 * of day, and both sides refuse a batch that holds anything else.
 */
export const STEPS = ["visit", "product", "search", "empty", "basket", "address", "delivery", "pay", "sent", "order"] as const
export type Step = (typeof STEPS)[number]
/** What brought a visit. `own` is the company's other website, `other` any website not named here. */
export const SOURCES = ["search", "ai", "social", "chat", "email", "ad", "own", "other", "direct"] as const
export type Source = (typeof SOURCES)[number]

/** Words of a search that found nothing: letters only, so no number and no email. */
export const searchWords = z.string().min(2).max(60).regex(/^[\p{L}\p{M}' -]+$/u)
/** Medusa's number of a product. */
export const productId = z.string().regex(/^[\w-]{1,64}$/)
/** One of the shop's own texts, by its address: "articles/how-to" or "pages/about". */
export const textName = z.string().regex(/^(articles|pages)\/[a-z0-9-]{1,60}$/)
const many = z.int().min(1).max(1_000_000_000)

const row = z.strictObject({
  shop: z.string().regex(/^[a-z0-9-]+$/),
  /** In UTC, which is also the time in Ghana. */
  day: z.iso.date(),
  /** The country's shop that was looked at. None on the page where people choose one. */
  country: z.string().regex(/^[a-z]{2}$/).nullable(),
  steps: z.partialRecord(z.enum(STEPS), many),
  sources: z.partialRecord(z.enum(SOURCES), many),
  emptyFor: z.record(searchWords, many),
  /** Pieces ordered of each product. Left out when there are none, so that an older dashboard still takes the rest. */
  sold: z.record(productId, many).optional(),
  /** For each of the shop's own texts: how often it was opened, what brought the visits that began there, and how often a product was opened from it. Left out when there are none. */
  reads: z.record(textName, many).optional(),
  landed: z.record(z.string().regex(new RegExp(`^(${SOURCES.join("|")}) (articles|pages)/[a-z0-9-]{1,60}$`)), many).optional(),
  led: z.record(textName, many).optional(),
})
export type Row = z.infer<typeof row>
/** The numbers are what to add to the day. A batch that comes twice has the same `batch`, and counts once. */
export const totalsSchema = z.strictObject({ batch: z.uuid(), totals: z.array(row).min(1).max(2000) })
export type Totals = z.infer<typeof totalsSchema>

/** What the dashboard tells the shop: pieces of each product, for the shops that show them. */
export const soldSchema = z.object({ shops: z.record(z.string(), z.record(productId, many)) })
export type Sold = z.infer<typeof soldSchema>

import { z } from "zod"

/**
 * What the dashboard sends and asks. The batch is the shop's own (src/settings/measure.ts in the shop), and
 * tests/measuring.test.ts fails when the two differ. No field for a person, an address, a basket or a time of day.
 */
const STEPS = ["visit", "product", "search", "empty", "basket", "address", "delivery", "pay", "sent", "order"] as const
const SOURCES = ["search", "ai", "social", "chat", "email", "ad", "own", "other", "direct"] as const
export const KINDS = ["step", "source", "words", "sold", "reads", "landed", "led"] as const
export type Kind = (typeof KINDS)[number]

const shop = z.string().regex(/^[a-z0-9-]+$/), country = z.string().regex(/^[a-z]{2}$/), days = z.int().min(1).max(400)
const searchWords = z.string().min(2).max(60).regex(/^[\p{L}\p{M}' -]+$/u), productId = z.string().regex(/^[\w-]{1,64}$/), textName = z.string().regex(/^(articles|pages)\/[a-z0-9-]{1,60}$/)
const many = z.int().min(1).max(1_000_000_000)
const row = z.strictObject({
  shop, day: z.iso.date(), country: country.nullable(),
  steps: z.partialRecord(z.enum(STEPS), many), sources: z.partialRecord(z.enum(SOURCES), many), emptyFor: z.record(searchWords, many),
  sold: z.record(productId, many).optional(), reads: z.record(textName, many).optional(),
  landed: z.record(z.string().regex(new RegExp(`^(${SOURCES.join("|")}) (articles|pages)/[a-z0-9-]{1,60}$`)), many).optional(), led: z.record(textName, many).optional(),
})
export const batchShape = z.strictObject({ batch: z.uuid(), totals: z.array(row).min(1).max(2000) })
export type Batch = z.infer<typeof batchShape>

export const asked = z.strictObject({ shop, days, country: country.optional() })
export const ofShop = z.strictObject({ shop })
export const soldAsked = z.strictObject({ shops: z.array(z.strictObject({ shop, days, least: z.int().min(1) })).max(1000) })
/** One shop, from one day until before another. */
export type SoldIn = { shop: string; from: string; before: string }
export const carriedShape = z.strictObject({ rows: z.array(z.strictObject({ shop, day: z.iso.date(), country: z.union([country, z.literal("")]), kind: z.enum(KINDS), name: z.string().min(1).max(200), count: z.int().min(0) })).min(1).max(2000) })
export type Carried = z.infer<typeof carriedShape>["rows"]

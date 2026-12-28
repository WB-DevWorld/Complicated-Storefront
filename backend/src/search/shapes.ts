import { z } from "zod"

/**
 * What a store hands over about its goods, and what a page asks. The shop's server writes the same shapes
 * (src/settings/all-stores.ts in the shop), and tests/search.test.ts fails when the two differ. There is no field for a
 * customer, a cost or a number of pieces.
 */
const store = z.string().regex(/^[a-z0-9-]{1,100}$/), country = z.string().regex(/^[a-z]{2}$/), currency = z.string().regex(/^[a-z]{3}$/)
const item = z.string().regex(/^[\w-]{1,64}$/), words = z.string().min(1).max(500), name = z.string().regex(/^[a-z0-9-]{1,100}$/)
/** As Medusa writes it: 12.5 for 12.50. */
const amount = z.number().positive().max(1e12)

export const good = z.strictObject({
  item, handle: z.string().min(1).max(300), title: words, brand: words.optional(), picture: z.url({ protocol: /^https?$/ }).max(2000).optional(),
  /** Codes and the numbers under the bars, of every size. */
  codes: z.array(z.string().min(1).max(100)).max(200), /** Categories, sizes and facts, only to be found by. */ more: z.array(words).max(200),
  /** The company that sells it. */
  seller: z.strictObject({ name, title: words }).optional(),
  /** Left out: people ask for the price. */
  price: amount.optional(), was: amount.optional(), from: z.boolean(), inStock: z.boolean(),
})
export type Good = z.infer<typeof good>
export const goodsShape = z.strictObject({ store, turn: z.uuid(), currency, goods: z.array(good).min(1).max(200) })
export const turnShape = z.strictObject({ stores: z.array(store).max(5000) })
export const doneShape = z.strictObject({ store, turn: z.uuid(), sold: z.array(z.strictObject({ country, currency })).max(300) })

export const SORTS = ["relevance", "price-asc", "price-desc"] as const
export const searchShape = z.strictObject({
  /** The stores that the asking page may name. Nothing of another one is ever answered. */
  stores: z.array(store).min(1).max(5000), country, /** The one the page shows its own prices in. Prices are only compared within it. */ currency,
  q: z.string().max(200).optional(), /** The same search in other words, from the shop's own list of them. */ also: z.array(z.string().min(1).max(200)).max(10).optional(),
  /** Only this store, and only this seller in it. */
  store: store.optional(), seller: name.optional(),
  inStock: z.boolean().optional(), min: amount.optional(), max: amount.optional(), sort: z.enum(SORTS).default("relevance"),
  limit: z.int().min(1).max(60), offset: z.int().min(0).max(2000),
})
export type Search = z.infer<typeof searchShape>
export const compareShape = z.strictObject({ stores: z.array(store).min(1).max(5000), country, currency, store, handle: z.string().min(1).max(300) })
export type Compare = z.infer<typeof compareShape>

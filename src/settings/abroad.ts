import { z } from "zod"

const worth = z.number().positive()
/**
 * Countries that goods are sent to from another one (docs/architecture/SELLING-ABROAD.md), by code. Nobody can pay
 * in a country abroad before it stands here: somebody has to decide first who pays its import duty. Only the
 * server's own file sets it.
 */
export const abroadSettings = z.record(z.string().regex(/^[a-z]{2}$/), z.object({
  /** Who pays import duty and tax: the customer to the carrier on arrival, or the shop, which has them in its prices. */
  duties: z.enum(["customer", "shop"]),
  /** What the goods of one order must be worth at least, and at most, in the currency of the country's prices. Without delivery, after discounts. */
  goodsFrom: worth.optional(), goodsTo: worth.optional(),
}).refine((c) => !c.goodsFrom || !c.goodsTo || c.goodsFrom <= c.goodsTo, "goodsFrom is above goodsTo")).default({})

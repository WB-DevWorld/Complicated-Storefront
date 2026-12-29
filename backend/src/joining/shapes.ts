import { z } from "zod"

// What the shop says: a copy of src/settings/joining.ts, compared by tests/joining.test.ts.
export const NAME = 120, SELLS = 500, EMAIL = 200
/** Days until a request is deleted by itself: from the asking while nobody answers, and from the answer. */
export const UNANSWERED = 90, ANSWERED = 30
export const KINDS = ["sell", "store"] as const
/** A stranger's words that staff will read. A web address is the use that junk has for them. */
const LINK = /https?:|www\.|:\/\/|<|>/i
const line = z.string().trim().min(2).max(NAME).regex(/^\P{Cc}+$/u).refine((x) => !LINK.test(x), "link")
export const joinDetails = z.object({
  business: line, country: z.string().regex(/^[A-Z]{2}$/), email: z.email().max(EMAIL),
  sells: z.string().trim().min(3).max(SELLS).refine((x) => !LINK.test(x), "link"),
})
const shop = z.string().regex(/^[a-z0-9-]+$/)
export const joinAskSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("look"), shop }),
  z.object({ do: z.literal("keep"), shop, request: joinDetails.extend({ request_id: z.uuid(), kind: z.enum(KINDS), lang: z.string().regex(/^[a-z]{2}$/) }) }),
])
export type JoinAsk = z.infer<typeof joinAskSchema>
export type Kind = (typeof KINDS)[number]

const person = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300) }), id = z.int().positive()
export const forStaff = {
  list: z.strictObject({ shop }), stores: z.strictObject({}), one: z.strictObject({ shop, id }),
  takes: z.strictObject({ shop, person, sell: z.boolean(), store: z.boolean() }),
  answer: z.strictObject({ shop, person, id, do: z.enum(["yes", "no", "remove"]), brand: z.int().positive().optional() }),
  taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(200) }),
}

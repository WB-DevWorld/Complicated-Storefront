import { z } from "zod"

/**
 * A business that asks to sell in a shop or to open a store of its own: what the form asks, and what the shop and the
 * dashboard say to each other about it, at SETTINGS_URL/joining (docs/architecture/ASKING-TO-JOIN.md).
 */
export const NAME = 120, SELLS = 500, EMAIL = 200
/** Days until a request is deleted by itself: from the asking while nobody answers, and from the answer. */
export const UNANSWERED = 90, ANSWERED = 30
export const KINDS = ["sell", "store"] as const
export type Kind = (typeof KINDS)[number]
/** A stranger's words that staff will read. A web address is the use that junk has for them. */
export const LINK = /https?:|www\.|:\/\/|<|>/i
const line = z.string().trim().min(2).max(NAME).regex(/^\P{Cc}+$/u).refine((x) => !LINK.test(x), "link")
export const joinDetails = z.object({
  business: line, country: z.string().regex(/^[A-Z]{2}$/), email: z.email().max(EMAIL),
  sells: z.string().trim().min(3).max(SELLS).refine((x) => !LINK.test(x), "link"),
})
export type JoinDetails = z.infer<typeof joinDetails>

const shop = z.string().regex(/^[a-z0-9-]+$/)
export const joinAskSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("look"), shop }),
  /** `request_id` is its key: the same one again changes nothing. */
  z.object({ do: z.literal("keep"), shop, request: joinDetails.extend({ request_id: z.uuid(), kind: z.enum(KINDS), lang: z.string().regex(/^[a-z]{2}$/) }) }),
])
export type JoinAsk = z.infer<typeof joinAskSchema>
/** What this shop takes now. `countries`: where a store of one's own can be paid. */
export const joinToldSchema = z.object({ sell: z.boolean(), store: z.boolean(), countries: z.array(z.string().regex(/^[A-Z]{2}$/)) })
export type JoinTold = z.infer<typeof joinToldSchema>

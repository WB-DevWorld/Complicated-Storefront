import { z } from "zod"

/**
 * Reviews by customers. They are kept in the dashboard's database, where staff check them. This is
 * what the shop and the dashboard say to each other about them, at SETTINGS_URL/reviews.
 */
export const WORDS = 2000, NAME = 40
/** Why staff may refuse a review. Few stars is not a reason, and there is no such choice. */
export const REASONS = { "off-topic": "Not about the product", insult: "Insults or hate", private: "Holds somebody's private details", advert: "An advert or a link", fake: "Fake, or paid for", unlawful: "Against the law" } as const
export type Reason = keyof typeof REASONS
export const reasonNames = Object.keys(REASONS) as [Reason, ...Reason[]]

const fingerprint = z.string().regex(/^[\w-]{43}$/), id = z.string().regex(/^[\w-]{1,120}$/)
/**
 * Whose review of what. `by` stands for the person and `proof` for the order of this product. Both
 * are one-way fingerprints made with the shop's own secret: nobody can read a person or an order from them.
 */
const whose = { shop: z.string().regex(/^[a-z0-9-]+$/), product: id, by: fingerprint, proof: fingerprint }
export const askSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("find"), ...whose }),
  z.object({ do: z.literal("remove"), ...whose }),
  z.object({ do: z.literal("save"), ...whose, title: z.string().trim().min(1).max(300), stars: z.int().min(1).max(5), words: z.string().trim().min(1).max(WORDS), name: z.string().trim().min(1).max(NAME), lang: z.enum(["en", "fr"]) }),
])
export type Ask = z.infer<typeof askSchema>

const ownSchema = z.object({ stars: z.int().min(1).max(5), words: z.string(), name: z.string(), state: z.enum(["waiting", "shown", "refused"]), reason: z.enum(reasonNames).nullish() })
export type Own = z.infer<typeof ownSchema>
/** The answer to every ask: this person's review as it now is, or none. */
export const answerSchema = z.object({ own: ownSchema.nullable() })

const reviewSchema = z.object({ product: id, stars: z.int().min(1).max(5), words: z.string().min(1), name: z.string().min(1), lang: z.enum(["en", "fr"]), at: z.iso.datetime(), answer: z.string().min(1).optional() })
export type Review = z.infer<typeof reviewSchema>
/** Every review that staff approved, by shop, newest first. */
export const shownSchema = z.object({ shops: z.record(z.string(), z.array(reviewSchema)) })

import { z } from "zod"

/**
 * What the shop's servers ask about the sellers in a customer's order, at SETTINGS_URL/sellers. The back end holds the
 * rules (docs/architecture/DISPUTES-AND-RATINGS.md). `email` is the one that AccessLobby has confirmed for whoever is
 * signed in, never one from a form.
 */
export const ABOUT = ["late", "different", "damaged", "other"] as const
/** The largest picture that the shop takes, in bytes, before the dashboard draws it again. The browser makes a larger one smaller first. */
export const DISPUTE_PICTURE = 3 * 1024 * 1024, DISPUTE_PICTURES = 6
export const DISPUTE_WORDS = 3000, RATING_WORDS = 1000
const id = (start: string) => z.string().regex(new RegExp(`^${start}_[0-9a-f-]{36}$`)), minor = z.int().min(0).max(1e12)
const customer = { shop: z.string().regex(/^[a-z0-9-]+$/).max(100), email: z.email().max(254) }
export const sellersAskSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("order"), ...customer, order: z.string().regex(/^[\w-]{1,100}$/) }),
  z.object({ do: z.literal("open"), ...customer, part: id("prt"), about: z.enum(ABOUT), words: z.string().trim().min(1).max(DISPUTE_WORDS), amount: minor.min(1).nullish(), /** Where in the shop they are, for the emails about it. */ country: z.string().regex(/^[a-z]{2}$/), lang: z.enum(["en", "fr"]) }),
  z.object({ do: z.literal("act"), ...customer, dispute: id("dsp"), act: z.enum(["say", "accept", "withdraw", "appeal"]), words: z.string().trim().max(DISPUTE_WORDS).nullish(), amount: minor.nullish() }),
  z.object({ do: z.literal("picture"), ...customer, dispute: id("dsp"), picture: id("pic") }),
  z.object({ do: z.literal("picture-add"), ...customer, dispute: id("dsp"), /** The file, in base64. */ data: z.base64().min(1).max(Math.ceil(DISPUTE_PICTURE / 3) * 4) }),
  z.object({ do: z.literal("picture-drop"), ...customer, dispute: id("dsp"), picture: id("pic") }),
  z.object({ do: z.literal("rate"), ...customer, part: id("prt"), stars: z.int().min(1).max(5), words: z.string().trim().max(RATING_WORDS).nullish() }),
  z.object({ do: z.literal("unrate"), ...customer, part: id("prt") }),
])
export type SellersAsk = z.infer<typeof sellersAskSchema>

const side = z.enum(["customer", "seller", "store", "platform", "system"]), at = z.iso.datetime()
/** Amounts in whole minor units. */
const disputeSchema = z.object({
  id: id("dsp"), number: z.int(), about: z.enum(ABOUT), state: z.enum(["answering", "judging", "decided", "appealed", "over"]), outcome: z.enum(["withdrawn", "agreed", "judged"]).nullable(),
  asked: minor, offered: minor.nullable(), amount: minor.nullable(), paid_back: minor.nullable(), decided_by: z.enum(["store", "platform"]).nullable(), /** Empty until whoever has to act was told. */ answer_by: at.nullable(), due_at: at.nullable(), customer_content: z.boolean(),
  steps: z.array(z.object({ side, what: z.string(), words: z.string().nullable(), amount: minor.nullable(), at })),
  // An older dashboard doesn't say.
  pictures: z.array(z.object({ id: id("pic"), side: z.enum(["customer", "seller"]), at })).default([]),
})
export const pictureSchema = z.object({ data: z.base64() })
/** Each seller's part of one order. */
export const sellersOrderSchema = z.object({ parts: z.array(z.object({
  part: id("prt"), seller: z.object({ name: z.string(), own: z.boolean() }), currency: z.string(), mayOpen: z.boolean(), most: minor, disputes: z.array(disputeSchema),
  mayRate: z.boolean(), rating: z.object({ stars: z.int(), words: z.string().nullable(), state: z.enum(["waiting", "shown", "refused"]).nullable(), reason: z.string().nullable(), reply: z.string().nullable() }).nullable(),
})) })
export type SellersOrder = z.infer<typeof sellersOrderSchema>

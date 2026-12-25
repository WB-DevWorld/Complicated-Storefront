import { z } from "zod"

/** What somebody can write about on the shop's help page. */
export const TOPICS = ["product", "order", "delivery", "payment", "return", "other"] as const
export type Topic = (typeof TOPICS)[number]
/** The longest message, and the longest of the other boxes. */
export const MESSAGE = 2000, SHORT = 120

/**
 * A shop's help page, at /help: its phone, WhatsApp and email, its opening times, the questions its
 * own pages answer, and a form. Left out, the shop has no such page. How it works: docs/architecture/CUSTOMER-SUPPORT.md.
 */
export const supportSettings = z.object({
  /** Within how many hours staff answer. The page promises it, so it must be true. Left out, nothing is promised. */
  answerHours: z.int().min(1).max(168).optional(),
}).optional()

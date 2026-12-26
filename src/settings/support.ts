import { z } from "zod"

/** What somebody can write about on the shop's help page. */
export const TOPICS = ["product", "order", "delivery", "payment", "return", "other"] as const
export type Topic = (typeof TOPICS)[number]
/** The longest message, and the longest of the other boxes. */
export const MESSAGE = 2000, SHORT = 120
/** The most that one entry of the list holds: a message, or what a form put together. */
export const WORDS = 2 * MESSAGE

/**
 * A shop's help page, at /help: its phone, WhatsApp and email, its opening times, the questions its
 * own pages answer, and a form. Left out, the shop has no such page. How it works: docs/architecture/CUSTOMER-SUPPORT.md.
 */
export const supportSettings = z.object({
  /** Within how many hours staff answer. The page promises it, so it must be true. Left out, nothing is promised. */
  answerHours: z.int().min(1).max(168).optional(),
  /** Messages and requests to return go to the dashboard's list too, where staff answer them. Left out, they are only an email. */
  list: z.boolean().optional(),
}).optional()

// ---- What the shop and the dashboard say to each other, at SETTINGS_URL/requests ----
/** What a request is. A question about a price for many pieces is a kind of its own. */
export const KINDS = ["question", "return", "quote"] as const
export type Kind = (typeof KINDS)[number]
/** "waiting": staff have to do something. "answered": it is the customer's turn. */
export const STATES = ["waiting", "answered", "closed"] as const
export type State = (typeof STATES)[number]
/** How far a return has come. Staff set each by hand: nothing here moves goods or money. */
export const STAGES = ["asked", "agreed", "refused", "arrived", "refunded"] as const
export type Stage = (typeof STAGES)[number]
/** How the goods of an agreed return come back. Staff's own note, for whoever receives them. */
export const WAYS_BACK = ["brought", "collected"] as const
export type WayBack = (typeof WAYS_BACK)[number]
/** The number people say. It opens nothing: the customer's page needs a link that the shop locked. */
export const REF = /^[2-9A-HJ-NP-Z]{8}$/

const shop = z.string().regex(/^[a-z0-9-]+$/), ref = z.string().regex(REF), short = z.string().trim().min(1).max(SHORT)
/** The same message has the same fingerprint, so that it is kept once however often it comes. */
const same = z.string().regex(/^[\w-]{43}$/), words = z.string().trim().min(1).max(WORDS)
export const newSchema = z.object({
  do: z.literal("new"), shop, same, kind: z.enum(KINDS), topic: z.enum(TOPICS), name: short, email: short.optional(), phone: short.optional(), words, lang: z.enum(["en", "fr"]), country: z.string().regex(/^[a-z]{2}$/),
  product: z.object({ handle: z.string().min(1).max(200), title: z.string().trim().min(1).max(300) }).optional(),
  /** `own`: it came from the order's own page. Otherwise the customer typed it, and nobody has checked it. */
  order: z.object({ number: z.string().trim().min(1).max(40), own: z.boolean() }).optional(),
}).refine((x) => x.email || x.phone, "An email or a phone number is needed")
export const requestSchema = z.union([newSchema, z.discriminatedUnion("do", [
  z.object({ do: z.literal("look"), shop, ref }),
  z.object({ do: z.literal("write"), shop, ref, same, words }),
  z.object({ do: z.literal("rate"), shop, ref, helped: z.boolean() }),
  /** The shop is about to email this answer. Only one server hears yes. */
  z.object({ do: z.literal("take"), shop, message: z.int().positive() }),
  z.object({ do: z.literal("mailed"), shop, message: z.int().positive(), sent: z.boolean() }),
])])
export type NewRequest = z.infer<typeof newSchema>
export type AskRequest = z.infer<typeof requestSchema>
/** What the customer may see of a request. Staff's notes, names and who has it are never in it. */
export const talkSchema = z.object({ ref, kind: z.enum(KINDS), topic: z.enum(TOPICS), state: z.enum(STATES), stage: z.enum(STAGES).nullable(), order: z.string().nullable(), product: z.string().nullable(), helped: z.boolean().nullable(), full: z.boolean(),
  list: z.array(z.object({ from: z.enum(["customer", "shop"]), words: z.string(), at: z.iso.datetime() })) })
export type Talk = z.infer<typeof talkSchema>
/** The answer to every ask. `talk` is null when there is no such request in this shop; `yes` answers "take". */
export const toldSchema = z.object({ talk: talkSchema.nullable(), yes: z.boolean().optional() })
/** Answers of staff that still have to go out by email. The shop's server sends them, because the password of its mail stays there. */
export const mailsSchema = z.object({ mails: z.array(z.object({ message: z.int().positive(), shop, ref, to: z.string(), name: z.string(), lang: z.enum(["en", "fr"]), country: z.string(), words: z.string() })) })
export type Mail = z.infer<typeof mailsSchema>["mails"][number]

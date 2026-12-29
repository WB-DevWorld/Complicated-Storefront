import { z } from "zod"

/**
 * What the shop says about a customer's request. It is a copy of the shop's own rules (src/settings/support.ts), and
 * tests/service.test.ts fails when the two differ. The dashboard has checked it once before it comes here.
 */
export const TOPICS = ["product", "order", "delivery", "payment", "return", "other"] as const
/** The longest message, and the longest of the other boxes. */
export const MESSAGE = 2000, SHORT = 120
/** The most that one entry of the list holds: a message, or what a form put together. */
export const WORDS = 2 * MESSAGE

/** What a request is. A question about a price for many pieces is a kind of its own. */
export const KINDS = ["question", "return", "quote", "wanted"] as const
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

// ---- Something the shop doesn't have ----
/** Sold out; a size, colour or kind that isn't there; or a product the shop doesn't sell yet. */
export const MISSING = ["back", "version", "new"] as const
export type Missing = (typeof MISSING)[number]
/** What the customer buys for: themselves, many pieces, or a business that sells it again. */
export const BUYERS = ["retail", "bulk", "wholesale"] as const
export type Buyer = (typeof BUYERS)[number]
/** Where the customer asked. Whatever comes from the shop's own pages is "web"; staff write down the others. */
export const CHANNELS = ["web", "store", "phone", "chat"] as const
export type Channel = (typeof CHANNELS)[number]
/** How far buying it has come. Nothing here buys anything: ERPNext does. */
export const STEPS = ["asked", "buying", "coming", "here", "declined"] as const
export type Step = (typeof STEPS)[number]
/** Still wanted: the next customer joins it, and it is bought. */
export const OPEN_STEPS: readonly Step[] = ["asked", "buying", "coming"]
/** The most pieces one request asks for. */
export const MOST_WANTED = 100_000

/** The number people say. It opens nothing: the customer's page needs a link that the shop locked. */
export const REF = /^[2-9A-HJ-NP-Z]{8}$/

const shop = z.string().regex(/^[a-z0-9-]+$/), ref = z.string().regex(REF), short = z.string().trim().min(1).max(SHORT)
/** The same message has the same fingerprint, so that it is kept once however often it comes. */
const id = z.string().regex(/^[\w-]{1,100}$/), day = z.iso.date()
/** Our own id of what an outside business sells, which Medusa has in place of a product code (docs/architecture/OFFERS.md). */
export const INNER = /^ver_[0-9a-f-]{36}$/
/** Whether an outside business sells what is wanted, so that ERPNext must not hear of it. By the code alone for what was asked before the shop said so. */
export const isOutside = (w: { outside?: boolean | null; sku?: string | null }) => w.outside === true || INNER.test(w.sku ?? "")
/** `title` says what it is in the shop's own words, or in the customer's when the shop doesn't sell it. `variant`, `product` and `code` come from Medusa, never from the customer. */
export const wantedSchema = z.object({
  missing: z.enum(MISSING), title: z.string().trim().min(1).max(300), handle: z.string().min(1).max(200).optional(), product: id.optional(), variant: id.optional(), code: short.optional(), /** Medusa's own code, exactly. `code` is the number people read, which two products can share. */ sku: short.optional(),
  /** An outside business sells it, or a store of its own (`metadata.core`): it never goes to ERPNext. */ outside: z.boolean().optional(),
  quantity: z.int().min(1).max(MOST_WANTED), buyer: z.enum(BUYERS), place: short.optional(), by: day.optional(),
  /** The customer only wants to hear when it is back, and asks nothing that somebody has to answer. */
  quiet: z.boolean().optional(),
})
export type Wanted = z.infer<typeof wantedSchema>
const same = z.string().regex(/^[\w-]{43}$/), words = z.string().trim().min(1).max(WORDS)
export const newSchema = z.object({
  do: z.literal("new"), shop, same, kind: z.enum(KINDS), topic: z.enum(TOPICS), name: short, email: short.optional(), phone: short.optional(), words, lang: z.enum(["en", "fr"]), country: z.string().regex(/^[a-z]{2}$/),
  product: z.object({ handle: z.string().min(1).max(200), title: z.string().trim().min(1).max(300) }).optional(),
  /** `own`: it came from the order's own page. Otherwise the customer typed it, and nobody has checked it. */
  order: z.object({ number: z.string().trim().min(1).max(40), own: z.boolean() }).optional(),
  wanted: wantedSchema.optional(),
}).refine((x) => x.email || x.phone, "An email or a phone number is needed").refine((x) => (x.kind === "wanted") === Boolean(x.wanted), "What is wanted belongs to a request of that kind, and to no other")
export const requestSchema = z.union([newSchema, z.discriminatedUnion("do", [
  z.object({ do: z.literal("look"), shop, ref }),
  z.object({ do: z.literal("write"), shop, ref, same, words }),
  z.object({ do: z.literal("rate"), shop, ref, helped: z.boolean() }),
  /** The customer doesn't need it any more. */
  z.object({ do: z.literal("leave"), shop, ref }),
  /** It can be bought again in this country. Whoever asked from there hears it once, in these words. */
  z.object({ do: z.literal("back"), shop, want: z.int().positive(), country: z.string().regex(/^[a-z]{2}$/), words: z.object({ en: words, fr: words }) }),
  /** The shop is about to email this answer. Only one server hears yes. `by`: its own mark for this one try. Whoever didn't hear the answer asks again with the same mark, and hears the same. */
  z.object({ do: z.literal("take"), shop, message: z.int().positive(), by: same.optional() }),
  z.object({ do: z.literal("mailed"), shop, message: z.int().positive(), sent: z.boolean(), by: same.optional() }),
])])
export type NewRequest = z.infer<typeof newSchema>
export type AskRequest = z.infer<typeof requestSchema>

/** What the customer may see of a request. Staff's notes, names and who has it are never in it. */
export type Talk = { ref: string; kind: Kind; topic: (typeof TOPICS)[number]; state: State; stage: Stage | null; order: string | null; product: string | null; helped: boolean | null; full: boolean
  wanted: { missing: Missing; quantity: number; step: Step; expected: string | null; left: boolean } | null
  list: { from: "customer" | "shop"; words: string; at: string }[] }
export type Told = { talk: Talk | null; yes?: boolean }

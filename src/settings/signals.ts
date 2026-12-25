import { z } from "zod"
import { TARGET } from "./content"

/**
 * What a shop may say about how it is doing and how it serves people nearby. Staff switch each part
 * on by filling it in; left out, no page shows it. The figures for `sold` and `viewing` are always
 * counted, never typed: staff only choose from which number on they show.
 */
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const
export type Day = (typeof DAYS)[number]
/** The spans staff can choose for "sold", in days. */
export const SPANS = [7, 30, 90, 365] as const

/** Cards and wallets a shop can show that it takes. */
export const MARKS = ["visa", "mastercard", "mtn", "telecel", "airteltigo"] as const
export type PayMark = (typeof MARKS)[number]

const words = (max: number) => z.partialRecord(z.enum(["en", "fr"]), z.string().trim().min(1).max(max))
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const time = z.string().regex(TIME, "a time such as 07:30")
export const days = z.array(z.enum(DAYS)).min(1).transform((all) => DAYS.filter((d) => all.includes(d)))

export const signalSettings = z.object({
  /** Pieces ordered here in the last `days` days, from `least` pieces on. */
  sold: z.object({ least: z.int().min(1).default(10), days: z.literal(SPANS).default(30) }).optional(),
  /** Open pages of a product right now. Never below two: nobody should be told about themselves. */
  viewing: z.object({ least: z.int().min(2).default(3) }).optional(),
  /** How many customers the business has served. Only the business knows, so staff take it from their own records. */
  customers: z.int().min(1).max(1_000_000_000).optional(),
  /** Delivery on the day of the order: where to, ordered before what time, and on which days. */
  sameDay: z.object({ areas: words(120), before: time, days, to: z.string().max(500).regex(TARGET).optional() }).optional(),
  /** A place customers can come to. */
  place: z.object({
    address: z.string().trim().min(1).max(300), map: z.url({ protocol: /^https$/ }).optional(),
    hours: z.array(z.object({ days, from: time, to: time }).refine((h) => h.from < h.to, "it closes before it opens")).max(7).default([]),
  }).refine((p) => { const all = p.hours.flatMap((h) => h.days); return new Set(all).size === all.length }, "a day has two opening times").optional(),
  /** Where the shop's own riders go. The product page asks "there, or farther away?" and shows what goes for the answer. */
  area: words(60).optional(),
  /** The business's page on Google. The figures are the ones that page shows, copied by staff; without them there is only the link. */
  google: z.object({ url: z.url({ protocol: /^https$/ }), rating: z.number().min(1).max(5).multipleOf(0.1).optional(), count: z.int().min(1).optional() }).refine((g) => (g.rating === undefined) === (g.count === undefined), "the rating and the number of reviews go together").optional(),
  /** What people can pay with on the payment page, shown as small marks. */
  marks: z.array(z.enum(MARKS)).max(MARKS.length).default([]),
  /** Whether businesses may ask for trade prices, on a server that knows where to send the request (`tradeRequests`). */
  business: z.boolean().default(true),
}).prefault({})
export type Signals = z.infer<typeof signalSettings>

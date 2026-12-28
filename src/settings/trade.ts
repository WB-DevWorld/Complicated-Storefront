import { z } from "zod"

/**
 * A business's request for trade prices: what the form asks, and what the shop and the dashboard say to each other
 * about it, at SETTINGS_URL/trade, when the back end keeps such requests (docs/architecture/SIGN-IN.md).
 */
/** The Bridge's own limits (its trade_requests.py). */
export const TRADE_SHORT = 140, TRADE_LONG = 2000
const line = z.string().trim().min(1).max(TRADE_SHORT), long = z.string().trim().min(1).max(TRADE_LONG)
export const tradeDetails = z.object({
  request_id: z.uuid(),
  business_name: line, contact_name: line, phone: line.regex(/^[+\d][\d\s().-]{6,24}$/), town: line, region: line,
  tin: line, registration_number: z.string().trim().max(TRADE_SHORT), what_the_business_does: long, what_and_how_much: long,
})
export type TradeDetails = z.infer<typeof tradeDetails>

const shop = z.string().regex(/^[a-z0-9-]+$/)
export const tradeAskSchema = z.discriminatedUnion("do", [
  /** `request_id` is its key: the same one again changes nothing. Email and customer come from the sign-in, never from the form. */
  z.object({ do: z.literal("keep"), shop, request: tradeDetails.extend({ email: z.email().max(TRADE_SHORT), medusa_customer_id: z.string().regex(/^cus_\w{1,100}$/) }) }),
  z.object({ do: z.literal("look"), shop, request_id: z.uuid() }),
])
export type TradeAsk = z.infer<typeof tradeAskSchema>
/** "received": not tried yet. "waiting": tried, and tried again. "sent": the sales team has it. "stopped": a person has to look at it. */
export const TRADE_STATES = ["received", "waiting", "sent", "stopped"] as const
export type TradeState = (typeof TRADE_STATES)[number]
export const tradeToldSchema = z.object({ request: z.object({ state: z.enum(TRADE_STATES), reference: z.string().nullable() }).nullable() })
export type TradeTold = z.infer<typeof tradeToldSchema>

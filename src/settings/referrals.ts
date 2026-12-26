import { z } from "zod"

/**
 * A code in a link, `?ref=KOFI2345`. Eight characters at most, because ERPNext's Sales Partner has room for no
 * more. Capitals only: other websites add a `ref` of their own, mostly in small letters, and that is nobody's code.
 */
export const REFERRAL_CODE = /^[A-Z0-9]{4,8}$/

/**
 * Following a referral link to the order that came of it (docs/architecture/REFERRALS.md). Left out, a code in a
 * link means nothing and nothing is kept. No reward, rate or payout is decided here.
 */
export const referralSettings = z.object({
  /** How many days after opening the link an order still counts. */
  days: z.int().min(1).max(90).default(30),
}).optional()

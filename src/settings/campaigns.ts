import { z } from "zod"

/**
 * What a campaign link may say of itself in `utm_source`, `utm_medium` and `utm_campaign`, once in small letters
 * and with `_` for spaces. No `@` and no seven digits in a row, so that no email address or phone number gets in.
 */
export const CAMPAIGN_WORD = /^(?!.*\d{7})[a-z0-9][a-z0-9._-]{0,39}$/

/**
 * Following a campaign link to the order that came of it (docs/architecture/CAMPAIGNS.md). Left out, nothing is
 * kept. Only the server's own file sets it, because the shop's privacy page has to say so first.
 */
export const campaignSettings = z.object({
  /** How many days after opening the link an order still counts. */
  days: z.int().min(1).max(90).default(30),
}).optional()

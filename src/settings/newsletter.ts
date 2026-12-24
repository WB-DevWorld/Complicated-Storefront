import { z } from "zod"

/** Newsletter sign-up. Left out, no page shows it. The mail service owns the list of addresses: the shop keeps none. */
export const newsletterSettings = z.object({
  service: z.literal("brevo"),
  /** This shop's own list in the service. Two brands never share one. */
  list: z.number().int().positive(),
  /** Names the variable with the service's key. */
  keyEnv: z.string().min(1),
  /** The sender of the email that asks people to confirm. The service must have checked it. */
  from: z.email(),
  /** At most this many of those emails a day, so that a robot can't use up what the service allows. */
  dailyLimit: z.number().int().positive().default(100),
}).optional()

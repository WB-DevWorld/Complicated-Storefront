import { z } from "zod"

/** Newsletter sign-up. Left out, no page shows it. Our list software (deploy/newsletter) holds the addresses: the shop keeps none. */
export const newsletterSettings = z.object({
  /** Name the variables with the list software's address and the shops' key to it. */
  urlEnv: z.string().min(1), keyEnv: z.string().min(1),
  /** This shop's own list. Two brands never share one. */
  list: z.number().int().positive(),
  /** The sender of the email that asks people to confirm. The mail service must know its domain. */
  from: z.email(),
  /** At most this many of those emails a day, so that a robot can't use up what the mail service allows. */
  dailyLimit: z.number().int().positive().default(100),
}).optional()

import { z } from "zod"

/**
 * How a shop takes part among the other shops of the platform. Everybody has one account, at
 * AccessLobby; whether that account may be used here is this shop's own choice. Left out, the shop
 * works as if it were alone: whoever signs in is its customer.
 */
export const accessSettings = z.object({
  /** Other shops may list this one. */
  found: z.boolean().default(false),
  /** This shop has a page that lists the others. */
  showsOthers: z.boolean().default(false),
  /** Somebody signed in at another shop comes in without signing in again. Off: whoever is new here signs in here. */
  sharedSignIn: z.boolean().default(false),
  /** What somebody who came in that way may do, until they sign in at this shop itself. Browsing is open to everybody. */
  visitors: z.object({
    /** Become a customer of this shop, after agreeing. */
    join: z.boolean().default(true),
    buy: z.boolean().default(true),
    review: z.boolean().default(true),
    /** Ask for trade prices. */
    trade: z.boolean().default(true),
  }).prefault({}),
}).optional()
export type Visitors = NonNullable<z.infer<typeof accessSettings>>["visitors"]

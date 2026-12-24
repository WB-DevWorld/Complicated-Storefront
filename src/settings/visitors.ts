import { z } from "zod"

/**
 * Visitor statistics in the company's own Umami (docs/architecture/VISITORS.md). Left out, nothing is
 * counted and pages load nothing for it. Only the server's file sets it, so the privacy page comes first.
 */
export const visitorSettings = z.object({
  /** Names the variable with Umami's address. */
  urlEnv: z.string(),
  /** The number Umami gave this shop. Not a secret. */
  websiteId: z.uuid(),
}).optional()

import { z } from "zod"

/** The email a customer gets for an order. Left out, the shop sends none. A record from the dashboard may set it where the server agrees (src/lib/published.ts). */
export const orderEmailSettings = z.object({
  /** The mail service, over SMTP with encryption from the first byte. */
  host: z.string().min(1), port: z.number().int().positive().max(65_535).default(465),
  /** The sender, which is also the name it signs in with. */
  from: z.email(),
  /** Names the variable with the password of that one address, never of the whole mail account. */
  passwordEnv: z.string().min(1),
  /** Names the variable with the secret Medusa signs its notices with. Left out, only a customer who comes back from paying gets the email. */
  noticeKeyEnv: z.string().min(1).optional(),
}).optional()

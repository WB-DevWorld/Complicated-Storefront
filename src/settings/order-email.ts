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
  /** Also when Mobile Money is confirmed, a parcel leaves, the order is cancelled, or money goes back. It needs the notices: Medusa's CETECH_ORDER_WEBHOOK_TOPICS names which of them come. */
  news: z.boolean().optional(),
}).optional()

/**
 * An email that the shop wrote and hands to the back end to send, at SETTINGS_URL/mails (docs/architecture/ORDER-EMAILS.md).
 * The back end reads the same shape in backend/src/messages/messages.controller.ts. `key` names it for ever within its
 * shop, so handing it over again is safe.
 */
export const handedMailSchema = z.strictObject({
  key: z.string().regex(/^[\w|-]{1,300}$/), shop: z.string().regex(/^[a-z0-9-]+$/), address: z.string().max(320).regex(/^[^\s<>]+@[^\s<>]+$/),
  subject: z.string().min(1).max(1000), text: z.string().min(1).max(1_000_000), html: z.string().min(1).max(3_000_000),
  /** When it was due. Too long after that it never goes out. */
  since: z.iso.datetime(),
})
export type HandedMail = z.infer<typeof handedMailSchema>

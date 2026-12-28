import { createHash } from "node:crypto"
import { createTransport } from "nodemailer"
import type { Sender } from "./senders.js"

// The shop's own way to its mail service (src/order-email/post.ts), and tests/messages.test.ts fails when the two send something different.
const CONNECT = 4_000, QUIET = 4_000

/** The email surely did not go out: the mail service said no, or was never reached. Any other failure may have come after it took the message. */
export function notSent(error: unknown) {
  const { code, responseCode, timeoutType } = error as { code?: string; responseCode?: number; timeoutType?: string }
  return typeof responseCode === "number" || ["EDNS", "EAUTH", "ETLS", "ECONNREFUSED", "ENOTFOUND"].includes(code ?? "") || ["CONNECT_TIMEOUT", "GREETING_TIMEOUT"].includes(timeoutType ?? "")
}
/** The mail service said never (5xx), not later. A sign-in it doesn't take says nothing about the email: somebody can put the password right. */
export function forGood(error: unknown) { const { code, responseCode } = error as { code?: string; responseCode?: number }; return (responseCode ?? 0) >= 500 && code !== "EAUTH" }
/** What may be written down about a fault. Its message can hold the customer's address. */
export function faultOf(error: unknown) { const { code, responseCode, name } = error as { code?: string; responseCode?: number; name?: string }; return [code ?? name, responseCode].filter(Boolean).join(" ") }

/** `key` gives the message its number, the same one the shop's server would give it: a mailbox can tell a copy from a second message. `automatic`: nobody typed it, and other programs are told so. */
export async function post(from: Sender, key: string, address: string, letter: { subject: string; text: string; html?: string }, automatic = false) {
  const carrier = createTransport({
    host: from.host, port: from.port, secure: true, auth: { user: from.from, pass: from.password },
    connectionTimeout: CONNECT, greetingTimeout: CONNECT, socketTimeout: QUIET, disableFileAccess: true, disableUrlAccess: true, logger: false,
  })
  try {
    await carrier.sendMail({ ...letter, to: { name: "", address }, from: { name: from.name, address: from.from }, ...(from.answerTo ? { replyTo: { name: "", address: from.answerTo } } : {}),
      messageId: `<${createHash("sha256").update(key).digest("hex").slice(0, 32)}@${from.from.split("@")[1]}>`, ...(automatic ? { headers: { "Auto-Submitted": "auto-generated" } } : {}) })
  } finally { carrier.close() }
}

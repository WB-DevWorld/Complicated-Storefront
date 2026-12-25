import { createHash } from "node:crypto"
import { createTransport } from "nodemailer"
import { secret, type Storefront } from "@/lib/config"

export type OrderEmail = NonNullable<Storefront["orderEmails"]>
export type Letter = { subject: string; text: string; html: string }
/** Medusa waits ten seconds for our answer. */
const CONNECT = 4_000, QUIET = 4_000

/** The email surely did not go out: the mail service said no, or was never reached. Any other failure may have come after it took the message. */
export function notSent(error: unknown) {
  const { code, responseCode, timeoutType } = error as { code?: string; responseCode?: number; timeoutType?: string }
  return typeof responseCode === "number" || ["EDNS", "EAUTH", "ETLS", "ECONNREFUSED", "ENOTFOUND"].includes(code ?? "") || ["CONNECT_TIMEOUT", "GREETING_TIMEOUT"].includes(timeoutType ?? "")
}
export async function post(shop: Storefront, to: OrderEmail, orderId: string, address: string, letter: Letter) {
  const carrier = createTransport({
    host: to.host, port: to.port, secure: true, auth: { user: to.from, pass: secret(to.passwordEnv, shop) },
    connectionTimeout: CONNECT, greetingTimeout: CONNECT, socketTimeout: QUIET, disableFileAccess: true, disableUrlAccess: true,
    // Never the address: logs are kept longer, and read by more people.
    logger: false,
  })
  try {
    await carrier.sendMail({
      ...letter, to: { name: "", address }, from: { name: shop.name, address: to.from }, ...(shop.brand.email ? { replyTo: shop.brand.email } : {}),
      // The same for the same order, so that a mailbox can tell a copy from a second message. A fingerprint, because
      // Medusa shows an order with its address to whoever knows its long number, and forwarded mail carries this along.
      messageId: `<${createHash("sha256").update(orderId).digest("hex").slice(0, 32)}@${to.from.split("@")[1]}>`, headers: { "Auto-Submitted": "auto-generated" },
    })
  } finally { carrier.close() }
}

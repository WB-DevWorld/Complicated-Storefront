import { z } from "zod"

/**
 * Who sends for a shop. MAIL_SENDERS is one JSON object, `{ "<shop's key>": { … } }`. MAIL_PASSWORDS is
 * `<shop's key>=<password>`, one for each shop, with a space between them. A shop that lacks one of the two, or
 * whose entry is wrong, has no sender here, and everything stays as it was without this area.
 */
const local = (host: string) => /^(127\.0\.0\.1|(.+\.)?localhost)$/.test(host)
const senderSchema = z.strictObject({
  /** The shop's name and public address with its path, as its customers know them. */
  name: z.string().trim().min(1).max(200), address: z.url().refine((u) => { const { protocol, hostname, search, hash } = new URL(u); return !search && !hash && (protocol === "https:" || local(hostname)) }).transform((u) => u.replace(/\/+$/, "")),
  /** The mail service, over SMTP with encryption from the first byte. `from` is also the name it signs in with. The same rules as src/settings/order-email.ts. */
  host: z.string().min(1), port: z.int().positive().max(65_535).default(465), from: z.email(),
  /** Where an answer goes. */
  answerTo: z.email().optional(),
})
export type Sender = z.infer<typeof senderSchema> & { password: string }

let read: { by: string; senders: Map<string, Sender> } | undefined
/** By the shop's key. Whoever needs it twice in one piece of work asks once. */
export function sendersNow(): ReadonlyMap<string, Sender> {
  const { MAIL_SENDERS: settings = "", MAIL_PASSWORDS: passwords = "" } = process.env, by = `${settings}\n${passwords}`
  if (read?.by === by) return read.senders
  const found = new Map<string, Sender>()
  // Names what is wrong, never a value.
  const wrong = (reason: string, storefront?: string) => console.error(JSON.stringify({ event: "mail_sender_not_used", ...(storefront ? { storefront } : {}), reason }))
  if (settings.trim()) try {
    const known = new Map(passwords.split(/\s+/).filter(Boolean).map((x) => { const cut = x.indexOf("="); return [x.slice(0, cut), x.slice(cut + 1)] }))
    for (const [shop, given] of Object.entries(z.record(z.string(), z.unknown()).parse(JSON.parse(settings)))) {
      const sender = senderSchema.safeParse(given), password = known.get(shop)
      if (!sender.success) wrong(`Not usable: ${sender.error.issues.map((i) => i.path.join(".") || i.code).join(", ")}`, shop)
      else if (!password) wrong("It has no password in MAIL_PASSWORDS", shop)
      else found.set(shop, { ...sender.data, password })
    }
  } catch { wrong("MAIL_SENDERS is no JSON object") }
  read = { by, senders: found }
  return found
}

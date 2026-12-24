import { secret, type Storefront } from "@/lib/config"
import type { place } from "@/lib/page"
import { wordsOn } from "@/components/look"
import { newsletterText } from "@/text/newsletter"

/** Brevo, the mail service: it sends the email that asks people to confirm, and holds the list. */
type Where = ReturnType<typeof place>
export type Newsletter = NonNullable<Storefront["newsletter"]>
const PATIENCE = 8_000

/** The shop's newsletter, once its record names one and this server has the key. Until then the sign-up shows nowhere. */
export const newsletterOf = (shop: Storefront): Newsletter | undefined => (shop.newsletter && process.env[shop.newsletter.keyEnv] ? shop.newsletter : undefined)

async function call(n: Newsletter, method: string, path: string, body?: object) {
  // Another address only for tests.
  const answer = await fetch(`${process.env.BREVO_URL ?? "https://api.brevo.com/v3"}${path}`, {
    method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE),
    headers: { "api-key": secret(n.keyEnv), accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body),
  })
  if (answer.status === 404) return null
  // Never the service's own message: it can repeat the address.
  if (!answer.ok) throw new Error(`the mail service answered ${answer.status}`)
  const text = await answer.text()
  return text ? (JSON.parse(text) as unknown) : {}
}
/** Runs one step. A failure goes to the log without the person's address. */
export async function worked(shop: Storefront, step: string, run: () => Promise<unknown>) {
  try { await run(); return true } catch (error) {
    console.error(JSON.stringify({ event: "newsletter_failed", storefront: shop.id, step, reason: (error as Error).message }))
    return false
  }
}

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export function confirmMail(w: Where, link: string) {
  const { shop, lang } = w, t = newsletterText(lang, shop.name), { primary } = shop.brand
  return {
    subject: t.subject,
    htmlContent: `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(t.subject)}</title></head><body style="margin:0;background:#f4f5f7;font:16px/1.5 Arial,sans-serif;color:#1d2433"><div style="max-width:32rem;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:10px;padding:24px"><h1 style="font-size:20px;margin:0 0 16px">${safe(shop.name)}</h1><p>${safe(t.mailBody)}</p><p style="margin:24px 0"><a href="${safe(link)}" style="display:inline-block;background:${primary};color:${wordsOn(primary)};padding:12px 20px;border-radius:8px;font-weight:bold;text-decoration:none">${safe(t.mailButton)}</a></p><p style="color:#566074;font-size:14px;margin:0">${safe(t.mailNot)}</p></div></div></body></html>`,
  }
}
export async function askToConfirm(w: Where, n: Newsletter, email: string, link: string) {
  const { name, brand } = w.shop
  const sent = await call(n, "POST", "/smtp/email", { sender: { name, email: n.from }, to: [{ email }], ...(brand.email ? { replyTo: { email: brand.email, name } } : {}), ...confirmMail(w, link), tags: ["newsletter-confirm"] })
  if (!sent) throw new Error("the mail service answered 404")
}

type Contact = { emailBlacklisted: boolean; listIds: number[] }
/** Adds somebody who confirmed. */
export async function add(w: Where, n: Newsletter, email: string) {
  const attributes = { SHOP_LANGUAGE: w.lang, SHOP_COUNTRY: w.country.toUpperCase(), CONFIRMED_ON: new Date().toISOString().slice(0, 10) }
  const at = `/contacts/${encodeURIComponent(email)}`
  const had = (await call(n, "GET", at)) as Contact | null
  if (had?.emailBlacklisted) {
    // Stopping at one brand stops the whole account's emails. Coming back to this one must not bring the others back.
    const others = had.listIds.filter((id) => id !== n.list)
    if (!(await call(n, "PUT", at, { emailBlacklisted: false, listIds: [n.list], ...(others.length ? { unlinkListIds: others } : {}), attributes }))) throw new Error("the contact is gone")
  } else if (!(await call(n, "POST", "/contacts", { email, listIds: [n.list], updateEnabled: true, attributes }))) throw new Error("the list is gone")
}

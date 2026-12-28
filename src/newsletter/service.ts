import { secret, type Storefront } from "@/lib/config"
import type { place } from "@/lib/page"
import { wordsOn } from "@/components/look"
import { newsletterText } from "@/text/newsletter"

/**
 * Our list software, listmonk: it sends the email that asks people to confirm, holds each shop's
 * list, and is where staff write newsletters. deploy/newsletter sets it up.
 */
type Where = ReturnType<typeof place>
export type Newsletter = NonNullable<Storefront["newsletter"]>
const PATIENCE = 8_000
/** The template in deploy/newsletter/setup.sql that carries an email a shop wrote. */
const CARRIER = 1000

/** The shop's newsletter, once its record names one and this server has its address and key. Until then the sign-up shows nowhere. */
export const newsletterOf = (shop: Storefront): Newsletter | undefined => (shop.newsletter && process.env[shop.newsletter.urlEnv] && (process.env[shop.newsletter.keyEnv] || shop.keys[shop.newsletter.keyEnv]) ? shop.newsletter : undefined)

/** `null` when it is already there. */
async function call(shop: Storefront, n: Newsletter, method: string, path: string, body?: object) {
  const answer = await fetch(new URL(`/api${path}`, secret(n.urlEnv)), {
    method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE),
    headers: { authorization: `token shop:${secret(n.keyEnv, shop)}`, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body),
  })
  if (answer.status === 409) return null
  // Never its own message: it can repeat the address.
  if (!answer.ok) throw new Error(`the list software answered ${answer.status}`)
  return ((await answer.json()) as { data: unknown }).data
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
    html: `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(t.subject)}</title></head><body style="margin:0;background:#f4f5f7;font:16px/1.5 Arial,sans-serif;color:#1d2433"><div style="max-width:32rem;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:10px;padding:24px"><h1 style="font-size:20px;margin:0 0 16px">${safe(shop.name)}</h1><p>${safe(t.mailBody)}</p><p style="margin:24px 0"><a href="${safe(link)}" style="display:inline-block;background:${primary};color:${wordsOn(primary)};padding:12px 20px;border-radius:8px;font-weight:bold;text-decoration:none">${safe(t.mailButton)}</a></p><p style="color:#566074;font-size:14px;margin:0">${safe(t.mailNot)}</p></div></div></body></html>`,
  }
}
export async function askToConfirm(w: Where, n: Newsletter, email: string, link: string) {
  const { subject, html } = confirmMail(w, link), reply = w.shop.brand.email
  // Curly brackets mean something to the list software, and quotes to an address.
  const plain = (text: string) => text.replace(/[{}"\\<>\r\n]/g, "")
  await call(w.shop, n, "POST", "/tx", { subscriber_mode: "external", subscriber_emails: [email], template_id: CARRIER, from_email: `"${plain(w.shop.name)}" <${n.from}>`, subject: plain(subject), data: { html }, content_type: "html", ...(reply ? { headers: [{ "Reply-To": reply }] } : {}) })
}

type Person = { id: number; email: string }
/** Adds somebody who confirmed. */
export async function add(w: Where, n: Newsletter, address: string) {
  const email = address.toLowerCase(), attribs = { [w.shop.id]: { language: w.lang, country: w.country, confirmed: new Date().toISOString().slice(0, 10) } }
  if (await call(w.shop, n, "POST", "/subscribers", { email, name: "", status: "enabled", lists: [n.list], attribs, preconfirm_subscriptions: true })) return
  // Known already, from another shop or from before. The search is a pattern, so its signs are made plain.
  const search = `^${email.replace(/[^a-z0-9@_-]/g, "\\$&")}$`
  const { results } = (await call(w.shop, n, "GET", `/subscribers?${new URLSearchParams({ search })}`)) as { results: Person[] }
  const id = results.find((p) => p.email.toLowerCase() === email)?.id
  if (!id) throw new Error("the list software lost somebody it knows")
  // Whoever stopped everything stays off every other list: that is kept for each list.
  await call(w.shop, n, "PATCH", `/subscribers/${id}`, { status: "enabled", attribs })
  await call(w.shop, n, "PUT", "/subscribers/lists", { ids: [id], action: "add", target_list_ids: [n.list], status: "confirmed" })
}

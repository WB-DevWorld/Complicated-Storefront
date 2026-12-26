import { createHash } from "node:crypto"
import { notSent, post } from "@/order-email/post"
import { type AskRequest, type Mail, mailsSchema, type NewRequest, REF, type Talk, toldSchema } from "@/settings/support"
import { fill } from "@/text/seo"
import { live, publicBase, storefronts, type Storefront } from "./config"
import { text } from "./text"
import { lock, unlock } from "./typed"

/**
 * What customers write, kept in the dashboard's list, where staff answer. The dashboard keeps the
 * conversation; this shop shows it to whoever has its locked link, and sends staff's answers by email,
 * because the password of the shop's mail stays on this server. Only for shops with `support.list`.
 */
const EVERY = 15_000, PATIENCE = 5_000
const settings = () => ({ url: process.env.SETTINGS_URL, key: process.env.SETTINGS_KEY })
export const keepsList = (shop: Storefront) => Boolean(shop.support?.list && !shop.preview && settings().url && settings().key)

async function call(init: RequestInit = {}) {
  const { url, key } = settings()
  const answer = await fetch(new URL("/requests", url), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), ...init, headers: { authorization: `Bearer ${key}`, ...(init.body ? { "content-type": "application/json" } : {}) } })
  if (!answer.ok) throw Object.assign(new Error(`The dashboard answered ${answer.status}`), { code: `HTTP_${answer.status}` })
  return answer.json() as Promise<unknown>
}
const say = async (ask: AskRequest) => toldSchema.parse(await call({ method: "POST", body: JSON.stringify(ask) }))

/** The same words from the same person about the same thing on one day are one message. */
export const samePrint = (...parts: unknown[]) => createHash("sha256").update(JSON.stringify([new Date().toISOString().slice(0, 10), ...parts])).digest("base64url")
/** Puts it in the list and gives its number. Null when the shop keeps none, or when nobody can say that it arrived: then the email to staff has to carry everything. */
export async function begin(shop: Storefront, ask: Omit<NewRequest, "do" | "shop">): Promise<string | null> {
  if (!keepsList(shop)) return null
  try { return (await say({ do: "new", shop: shop.id, ...ask })).talk?.ref ?? null } catch (error) {
    console.error(JSON.stringify({ event: "request_not_kept", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name }))
    return null
  }
}
/** Null when there is no such conversation in this shop. An error when the dashboard is away. */
export const talkOf = async (shop: Storefront, ref: string) => (await say({ do: "look", shop: shop.id, ref })).talk
export const writeOn = async (shop: Storefront, ref: string, words: string): Promise<Talk | null> => (await say({ do: "write", shop: shop.id, ref, words, same: samePrint(ref, words) })).talk
export const rate = async (shop: Storefront, ref: string, helped: boolean) => (await say({ do: "rate", shop: shop.id, ref, helped })).talk

// ---- The customer's own link ----
const scope = (shop: Storefront) => Buffer.from(`${shop.id}|help-talk`)
/** Locked for this shop: the number alone, which staff and emails name, opens nothing. */
export const talkLink = (shop: Storefront, ref: string) => lock(scope(shop), { ref })
export function openTalk(shop: Storefront, link: string) { const ref = link.length < 400 ? unlock<{ ref?: unknown }>(scope(shop), link)?.ref : undefined; return typeof ref === "string" && REF.test(ref) ? ref : null }

// ---- To staff: that something came in ----
/** Where staff answer it. Without the dashboard's address the email names the number only. */
export const deskLink = (shop: Storefront, ref: string) => { const at = live.dashboard; return at ? `${at}/admin/requests?${new URLSearchParams({ shop: shop.id, request: ref })}` : "" }
/** Says nothing of who wrote or what: that stands in the dashboard, which writes down who looked. */
export function notice(shop: Storefront, ref: string, about: string) {
  const t = text(shop.defaultLanguage)
  return { subject: `${shop.name}: ${t.helpMail}: ${about} (${ref})`.slice(0, 200), text: [`${t.helpMail}: ${about}`, `${t.talkNumber} ${ref}`, "", t.talkDesk, deskLink(shop, ref)].join("\n").trim() }
}

// ---- To the customer: what staff answered ----
export function answerLetter(shop: Storefront, m: Mail) {
  const t = text(m.lang), at = `${publicBase(shop)}/${m.country}/${m.lang}/help/talk/${talkLink(shop, m.ref)}`
  return { subject: `${fill(t.talkMail, { shop: shop.name })} (${m.ref})`, text: [`${t.talkDear} ${m.name},`, "", m.words, "", `${t.talkMailMore}\n${at}`, "", shop.name].join("\n") }
}
let said: string | undefined
const tell = (reason?: string) => { if (reason && reason !== said) console.error(JSON.stringify({ event: "requests_unavailable", reason })); said = reason }
async function round() {
  try {
    const { mails } = mailsSchema.parse(await call())
    for (const m of mails) {
      const shop = storefronts().find((s) => s.id === m.shop)
      if (!shop || !keepsList(shop)) continue
      // Only one of the shop's servers hears yes. One that stops after this leaves "nobody knows", never two emails.
      if (!(await say({ do: "take", shop: m.shop, message: m.message })).yes) continue
      // Without a mailbox here nothing goes out, and staff see that beside the answer.
      let sent = Boolean(shop.orderEmails)
      if (shop.orderEmails) try { await post(shop, shop.orderEmails, `answer|${m.shop}|${m.message}`, m.to, answerLetter(shop, m), { person: true }) } catch (error) {
        console.error(JSON.stringify({ event: "answer_not_sent", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name }))
        // When it may have gone out after all, staff are told so and decide.
        if (!notSent(error)) continue
        sent = false
      }
      await say({ do: "mailed", shop: m.shop, message: m.message, sent })
    }
    tell()
  } catch (error) { tell((error as { code?: string }).code ?? (error as Error).name) }
}
/** Looks for answers that wait to go out, as long as a shop here keeps its requests in the dashboard. */
export function followAnswers() {
  if (!settings().url || !settings().key) return
  const next = () => void setTimeout(() => void (storefronts().some(keepsList) ? round() : Promise.resolve()).finally(next), EVERY).unref()
  next()
}

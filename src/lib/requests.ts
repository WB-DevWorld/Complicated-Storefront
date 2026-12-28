import { createHash, randomBytes } from "node:crypto"
import { notSent, post } from "@/order-email/post"
import { type AskRequest, type Sought, type Mail, mailsSchema, type NewRequest, REF, type Talk, toldSchema } from "@/settings/support"
import { fill } from "@/text/seo"
import { backIn } from "./back"
import { anyStorefront, live, publicBase, storefronts, type Storefront } from "./config"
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

export async function call(init: RequestInit = {}, path = "/requests") {
  const { url, key } = settings()
  const answer = await fetch(new URL(path, url), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), ...init, headers: { authorization: `Bearer ${key}`, ...(init.body ? { "content-type": "application/json" } : {}) } })
  if (!answer.ok) throw Object.assign(new Error(`The dashboard answered ${answer.status}`), { code: `HTTP_${answer.status}` })
  return answer.json() as Promise<unknown>
}
const say = async (ask: AskRequest) => toldSchema.parse(await call({ method: "POST", body: JSON.stringify(ask) }))

/**
 * A page draws each form with a mark of its own, which goes into the print below. Without it, whoever
 * guesses what somebody else wrote and sends the same would be given that person's conversation.
 */
export const newMark = () => randomBytes(16).toString("base64url")
export const markOf = (form: FormData) => { const m = form.get("mark"); return typeof m === "string" && /^[\w-]{22}$/.test(m) ? m : "" }
/** The same words from the same form on one day are one message. */
export const samePrint = (...parts: unknown[]) => createHash("sha256").update(JSON.stringify([new Date().toISOString().slice(0, 10), ...parts])).digest("base64url")
/** Puts it in the list and gives its number. Null when the shop keeps none, or when nobody can say that it arrived: then the email to staff has to carry everything. */
export const begin = async (shop: Storefront, ask: Omit<NewRequest, "do" | "shop">): Promise<string | null> => (await beginNew(shop, ask))?.ref ?? null
/** The same, and whether nobody had asked for this before. Only of use for something the shop doesn't have. */
export async function beginNew(shop: Storefront, ask: Omit<NewRequest, "do" | "shop">): Promise<{ ref: string; first: boolean } | null> {
  if (!keepsList(shop)) return null
  try { const { talk, yes } = await say({ do: "new", shop: shop.id, ...ask }); return talk && { ref: talk.ref, first: yes === true } } catch (error) {
    console.error(JSON.stringify({ event: "request_not_kept", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name }))
    return null
  }
}
/** Null when there is no such conversation in this shop. An error when the dashboard is away. */
export const talkOf = async (shop: Storefront, ref: string) => (await say({ do: "look", shop: shop.id, ref })).talk
export const writeOn = async (shop: Storefront, ref: string, words: string): Promise<Talk | null> => (await say({ do: "write", shop: shop.id, ref, words, same: samePrint(ref, words) })).talk
export const leave = async (shop: Storefront, ref: string) => (await say({ do: "leave", shop: shop.id, ref })).talk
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
/** How often Medusa is asked whether something is back. The answers to customers go out every 15 seconds. */
const LOOK = Number(process.env.BACK_SECONDS || 300) * 1000
let looked = 0
/** The dashboard writes to each customer once, however many servers of the shop find it. */
async function tellBack(awaited: Sought[]) {
  if (!awaited.length || Date.now() - looked < LOOK) return
  looked = Date.now()
  for (const list of Map.groupBy(awaited, (a) => `${a.shop}|${a.country}`).values()) {
    const shop = await anyStorefront(list[0]!.shop).catch(() => undefined)
    if (!shop || !keepsList(shop) || shop.closed) continue
    try { for (const { shop: _, ...back } of await backIn(shop, list[0]!.country, list)) await say({ do: "back", shop: shop.id, ...back }) } catch (error) {
      console.error(JSON.stringify({ event: "back_not_known", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name }))
    }
  }
}
/**
 * What this server is about to send, or has sent and not yet told. The mark (`by`) belongs to one try: when the dashboard's
 * answer gets lost on the way, the same question with the same mark gets the same answer, and nobody else can have taken it meanwhile.
 */
type Going = { mail: Mail; by: string; sent?: boolean; since: number }
const going = new Map<string, Going>(), HOUR = 3_600_000
async function carry(g: Going) {
  const { mail: m, by } = g, key = `${m.shop}|${m.message}`, over = () => { if (going.get(key) === g) going.delete(key) }
  const shop = await anyStorefront(m.shop).catch(() => undefined)
  if (!shop || !keepsList(shop)) { if (Date.now() - g.since > HOUR) over(); return }
  going.set(key, g)
  try {
    if (g.sent === undefined) {
      // Only one of the shop's servers hears yes. One that stops after this leaves "nobody knows", never two emails.
      if (!(await say({ do: "take", shop: m.shop, message: m.message, by })).yes) return over()
      over()
      // Without a mailbox here nothing goes out, and staff see that beside the answer.
      let sent = Boolean(shop.orderEmails), handed = false
      if (shop.orderEmails) try { const letter = answerLetter(shop, m); handed = true; await post(shop, shop.orderEmails, `answer|${m.shop}|${m.message}`, m.to, letter, { person: true }) } catch (error) {
        console.error(JSON.stringify({ event: "answer_not_sent", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name }))
        // When it may have gone out after all, staff are told so and decide.
        if (handed && !notSent(error)) return
        sent = false
      }
      g.sent = sent; going.set(key, g)
    }
    await say({ do: "mailed", shop: m.shop, message: m.message, sent: g.sent, by }); over()
  } catch (error) {
    // Refused is refused. Everything else is asked again in the next round, for an hour.
    if (/^HTTP_4(?!08|29)/.test((error as { code?: string }).code ?? "") || Date.now() - g.since > HOUR) over()
    throw error
  }
}
/** One look at the answers that wait. */
export async function answersRound() {
  try {
    let trouble: unknown
    // An answer the dashboard refused or stumbled over must not hold up the others. When it is away, all wait.
    const each = (g: Going) => carry(g).catch((error: unknown) => { if (!/^HTTP_/.test((error as { code?: string }).code ?? "")) throw error; trouble = error })
    const { mails, awaited } = mailsSchema.parse(await call())
    const before = [...going.values()], known = new Set(before.map((g) => `${g.mail.shop}|${g.mail.message}`))
    for (const g of before) await each(g)
    for (const m of mails) if (!known.has(`${m.shop}|${m.message}`)) await each({ mail: m, by: randomBytes(32).toString("base64url"), since: Date.now() })
    await tellBack(awaited)
    if (trouble) throw trouble
    tell()
  } catch (error) { tell((error as { code?: string }).code ?? (error as Error).name) }
}
/** Looks for answers that wait to go out, as long as a shop here keeps its requests in the dashboard. */
export function followAnswers() {
  if (!settings().url || !settings().key) return
  // While shops are loaded one at a time nobody here knows of all, so the dashboard is always asked.
  const next = () => void setTimeout(() => void (live.each || storefronts().some(keepsList) ? answersRound() : Promise.resolve()).finally(next), EVERY).unref()
  next()
}

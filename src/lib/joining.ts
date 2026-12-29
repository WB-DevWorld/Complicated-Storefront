import { randomUUID } from "node:crypto"
import { cookies } from "next/headers"
import { EMAIL, type JoinAsk, joinDetails, type JoinTold, joinToldSchema, type Kind, KINDS, NAME, SELLS } from "@/settings/joining"
import type { Storefront } from "./config"
import { goTo, type place } from "./page"
import { call } from "./requests"
import { seal, unseal } from "./session"
import { togetherAtMost } from "./shared-count"
import { lock, ROOM, unlock } from "./typed"

/**
 * A business asks to sell in this shop or to open a store of its own (docs/architecture/ASKING-TO-JOIN.md). Anybody can
 * send the form, so it proves nothing and gives nobody anything: staff read it in the dashboard and answer themselves.
 * The platform's owner says in the dashboard for each shop whether it is there, and for what. This shop sends no email.
 */
type Where = ReturnType<typeof place>
const FRESH = 60_000, known = new Map<string, { told: JoinTold | null; at: number }>()
const ask = async (said: JoinAsk) => joinToldSchema.parse(await call({ method: "POST", body: JSON.stringify(said) }, "/joining"))
const statusOf = (error: unknown) => (error as { code?: string }).code
const failed = (shop: Storefront, error: unknown) => console.error(JSON.stringify({ event: "joining_failed", storefront: shop.id, reason: statusOf(error) ?? (error as Error).name }))
/** What this shop takes now. Null: nothing, so there is no such page. An error: nobody can say. */
export async function takesOf(shop: Storefront): Promise<JoinTold | null> {
  if (shop.preview || shop.closed || !process.env.SETTINGS_URL || !process.env.SETTINGS_KEY) return null
  const had = known.get(shop.id)
  if (had && Date.now() - had.at < FRESH) return had.told
  let told: JoinTold | null
  try { told = await ask({ do: "look", shop: shop.id }) } catch (error) {
    if (statusOf(error) !== "HTTP_404") { failed(shop, error); throw error }
    told = null
  }
  if (told && !told.sell && !told.store) told = null
  known.set(shop.id, { told, at: Date.now() })
  return told
}

// ---- The form ----
/**
 * Our own mark on every form that this server drew: its number, and since when somebody had it. A program that sends the
 * form without opening the page has none, and the same mark sent a thousand times is one request.
 */
type Mark = { id: string; at: number }
const LEAST = 3_000, MOST = 24 * 3_600_000
const scope = (shop: Storefront, what: string) => Buffer.from(`${shop.id}|join-${what}`)
export const newJoinMark = (shop: Storefront) => lock(scope(shop, "form"), { id: randomUUID(), at: Date.now() } satisfies Mark)

const BOXES = ["mark", "kind", "business", "country", "email", "sells"] as const
export type JoinDraft = Partial<Record<(typeof BOXES)[number], string>>
/** What somebody typed in a form that didn't go out: back to their own browser only, encrypted, for a quarter of an hour. */
const cookieOf = (shop: Storefront) => `sf_${shop.id}_join`
export const joinDraft = async (shop: Storefront) => unlock<JoinDraft>(scope(shop, "draft"), (await cookies()).get(cookieOf(shop))?.value)
async function keepTyped(shop: Storefront, typed?: JoinDraft) {
  const jar = await cookies(), path = shop.publicPath || "/"
  if (!typed) return void (jar.has(cookieOf(shop)) && jar.set(cookieOf(shop), "", { path, maxAge: 0 }))
  const sealed = [typed, { ...typed, sells: "" }].map((d) => lock(scope(shop, "draft"), d)).find((x) => x.length <= ROOM)
  if (sealed) jar.set(cookieOf(shop), sealed, { httpOnly: true, sameSite: "lax", secure: shop.publicOrigin.startsWith("https:"), path, maxAge: 900 })
}

const sentScope = (shop: Storefront) => `${shop.id}|join`
/** Signed, so a link somebody else made can't show a request that was never sent. */
export const joinSent = (shop: Storefront, sent: string | undefined) => unseal(sentScope(shop), sent) !== undefined

/** How many one internet address may send in a day. Few, because a business asks once; the back end counts each email address and the whole shop too. */
const byVisitor = togetherAtMost("join-visitor", 86_400_000), VISITOR = 10
/** Answers the form. */
export async function takeJoin(w: Where, takes: JoinTold, form: FormData, visitor: string | null) {
  const { shop } = w, here = `${w.url}/sell-with-us`, done = async () => { await keepTyped(shop); return goTo(`${here}?sent=${encodeURIComponent(seal(sentScope(shop), "yes"))}`) }
  // A box that no person sees. A program that fills it in learns nothing.
  if (String(form.get("website") ?? "").trim()) return done()
  const typed = Object.fromEntries(BOXES.map((b) => [b, String(form.get(b) ?? "").replace(/\r\n?/g, "\n").trim().slice(0, b === "sells" ? SELLS + 1 : b === "mark" ? 400 : Math.max(NAME, EMAIL) + 1)])) as Required<JoinDraft>
  const again = async (error: string, mark = typed.mark) => { await keepTyped(shop, { ...typed, mark }); return goTo(`${here}?error=join_${error}`) }
  const mark = unlock<Mark>(scope(shop, "form"), typed.mark), age = mark ? Date.now() - mark.at : NaN
  // Too old, from elsewhere, or faster than a person types. With what they typed still there, one more press does it.
  if (!mark || age > MOST) return again("again", newJoinMark(shop))
  if (age < LEAST) return again("again")
  const kind = KINDS.find((k): k is Kind => k === typed.kind && takes[k]), found = joinDetails.safeParse({ ...typed, sells: typed.sells.replace(/\s+/g, " ") })
  if (!kind || !found.success) return again("details")
  if (visitor && !await byVisitor(`${shop.id}|${visitor}`, VISITOR)) return again("enough")
  try {
    await ask({ do: "keep", shop: shop.id, request: { ...found.data, request_id: mark.id, kind, lang: w.lang } })
    console.log(JSON.stringify({ event: "joining_asked", storefront: shop.id, kind }))
    return done()
  } catch (error) {
    // Never who asked, or what.
    failed(shop, error)
    if (statusOf(error) === "HTTP_404") known.delete(shop.id)
    return again(statusOf(error) === "HTTP_429" ? "enough" : "failed")
  }
}

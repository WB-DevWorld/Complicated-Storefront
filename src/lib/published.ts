import { readFile, rename, writeFile } from "node:fs/promises"
import { isDeepStrictEqual } from "node:util"
import { z } from "zod"
import { keepOwn } from "@/media/own"
import { fromFile, live, parseStorefronts, type Storefront, storefrontSchema } from "./config"
import { previewId } from "./preview"

/**
 * Shop records published from the operator dashboard. The shop never waits for the dashboard and
 * never depends on it: it starts from its file, asks every few seconds, and keeps what it has when
 * the dashboard is away or sends something that doesn't fit. Without SETTINGS_URL, nothing here runs.
 */
const EVERY = 15_000, PATIENCE = 5_000, PICTURES = 10_000
const answerSchema = z.object({ storefronts: z.array(z.unknown()), drafts: z.array(z.unknown()).default([]), dashboard: z.url().transform((u) => new URL(u).origin).optional().catch(undefined) })
export type Answer = z.input<typeof answerSchema>

const idOf = (raw: unknown) => String((raw as { id?: unknown } | null)?.id ?? "")
const reasonOf = (error: unknown) => (error instanceof z.ZodError ? error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : (error as Error).message).slice(0, 300)

/**
 * What a record may call for is decided on this server too, so a fault in the dashboard can't open
 * payment, send sign-ins elsewhere or give Medusa a key that isn't its own. Each kind of key has its
 * own ending. A shop in the file may also use the names the file gives it.
 */
type Role = "urlEnv" | "publishableKeyEnv" | "customerKeyEnv" | "edgeKeyEnv" | "privateKeyEnv" | "listsUrlEnv" | "listsKeyEnv"
const ENDS: Record<Role, RegExp> = { urlEnv: /^([A-Z0-9_]+_)?MEDUSA_URL$/, publishableKeyEnv: /^[A-Z0-9_]+_MEDUSA_KEY$/, customerKeyEnv: /^[A-Z0-9_]+_CUSTOMER_KEY$/, edgeKeyEnv: /^[A-Z0-9_]+_EDGE_KEY$/, privateKeyEnv: /^[A-Z0-9_]+_SIGNIN_KEY$/, listsUrlEnv: /^([A-Z0-9_]+_)?NEWSLETTER_URL$/, listsKeyEnv: /^([A-Z0-9_]+_)?NEWSLETTER_KEY$/ }
const namesIn = (s: Storefront | undefined): Record<Role, string | undefined> => ({ urlEnv: s?.medusa.urlEnv, publishableKeyEnv: s?.medusa.publishableKeyEnv, customerKeyEnv: s?.medusa.customerKeyEnv, edgeKeyEnv: s?.edgeKeyEnv, privateKeyEnv: s?.signIn?.privateKeyEnv, listsUrlEnv: s?.newsletter?.urlEnv, listsKeyEnv: s?.newsletter?.keyEnv })
function rightKeys(s: Storefront, ours: Storefront | undefined) {
  const theirs = namesIn(ours)
  for (const [role, name] of Object.entries(namesIn(s)) as [Role, string | undefined][])
    if (name && name !== theirs[role] && !ENDS[role].test(name)) throw new Error(`${name} is not a name this server accepts for ${role}`)
}
/** Payment, how delivery is paid, sign-in, the newsletter and connections follow the dashboard only for the shops named in SETTINGS_MAY_SELL. Any other keeps its file's, and a new one is closed. */
const mayFollow = (id: string) => (process.env.SETTINGS_MAY_SELL ?? "").split(",").map((x) => x.trim()).includes(id)
const guarded = (s: Storefront | undefined) => ({ checkoutCountries: s?.checkoutCountries ?? [], payments: s?.payments ?? [], signIn: s?.signIn, newsletter: s?.newsletter, ...(s ? { medusa: s.medusa, edgeKeyEnv: s.edgeKeyEnv, delivery: s.delivery } : {}) })
function hold(published: Storefront, ours: Storefront | undefined): { shop: Storefront; held?: string } {
  const { mixedBy: _, ...paid } = published.delivery
  // Customers type a password at the first and business details for the second, the third writes to them and the fourth lowers what they pay, so only the file decides. The dashboard has no field for them.
  // The same for who is told about page views, because the privacy page must say so first.
  const s = { ...published, earlierShop: ours?.earlierShop, tradeRequests: ours?.tradeRequests, orderEmails: ours?.orderEmails, visitors: ours?.visitors, discountCodes: ours?.discountCodes ?? false, tryCheckout: ours?.tryCheckout ?? false, delivery: { ...paid, ...(ours?.delivery.mixedBy ? { mixedBy: ours.delivery.mixedBy } : {}) } }
  if (mayFollow(s.id)) return { shop: s }
  const kept = guarded(ours), held = Object.entries(kept).filter(([k, v]) => !isDeepStrictEqual(s[k as keyof Storefront], v)).map(([k]) => k)
  return { shop: { ...s, ...kept }, ...(held.length ? { held: `Shown, but this server keeps its own ${held.join(", ")}. The server's SETTINGS_MAY_SELL must name this shop first.` } : {}) }
}

/** A shop whose keys this server doesn't have would answer every visitor with an error. */
function needsKeys(s: Storefront) {
  const missing = Object.values(namesIn(s)).filter((n) => n && !process.env[n])
  if (missing.length) throw new Error(`This server has no value for ${missing.join(", ")}`)
}
/** A draft can be looked at, never bought from, signed in to or found by a search engine. */
export function asPreview(s: Storefront, origin: string): Storefront {
  return { ...s, id: previewId(s.id), preview: true, publicOrigin: origin, publicPath: `/${s.id}`, hosts: [new URL(origin).host], edgeKeyEnv: undefined, checkoutCountries: [], payments: [], tryCheckout: false, signIn: undefined, newsletter: undefined, visitors: undefined,
    seo: { ...s.seo, indexedCountries: [] }, media: { ...s.media, offline: false } }
}

/** One bad record never holds back the others, and never takes a working shop away. */
export function merge(file: Storefront[], now: Storefront[], answer: Pick<z.infer<typeof answerSchema>, "storefronts" | "drafts">, previewOrigin?: string) {
  const refused: Record<string, string> = {}
  const ours = (id: string) => file.find((s) => s.id === id)
  let list = file
  const put = (s: Storefront) => { list = parseStorefronts([...list.filter((x) => x.id !== s.id), s]) }
  for (const raw of answer.storefronts) {
    const id = idOf(raw)
    try {
      const s = storefrontSchema.parse({ ...(raw as object), preview: false }), { shop, held } = hold(s, ours(id))
      rightKeys(shop, ours(id))
      needsKeys(shop)
      put(shop)
      if (held) refused[id] = held
    } catch (error) {
      refused[id] = reasonOf(error)
      const had = now.find((s) => s.id === id && !s.preview)
      try { if (had) put(had) } catch { /* its address went to another shop: the file's record stays */ }
    }
  }
  if (previewOrigin) for (const raw of answer.drafts) {
    const id = idOf(raw)
    try { const s = asPreview(storefrontSchema.parse(raw), previewOrigin); rightKeys(s, ours(id)); needsKeys(s); put(s) } catch (error) { refused[previewId(id)] = reasonOf(error) }
  }
  return { list, refused }
}

type State = { tag?: string; refused: Record<string, string>; said?: string }
const state: State = { refused: {} }
const say = (event: string, more: object) => { const line = JSON.stringify({ event, ...more }); if (line !== state.said) console.error(line); state.said = line }

function use(raw: unknown) {
  const answer = answerSchema.parse(raw), { list, refused } = merge(fromFile(), live.list ?? [], answer, process.env.PREVIEW_ORIGIN)
  live.list = list
  live.dashboard = answer.dashboard
  state.refused = refused
  if (Object.keys(refused).length) say("settings_refused", { refused })
}

export async function ask(url: string, key: string, copy = process.env.SETTINGS_COPY) {
  const answer = await fetch(new URL("/published", url), {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE),
    // The dashboard shows staff which records this shop could not use.
    headers: { authorization: `Bearer ${key}`, "x-refused": encodeURIComponent(JSON.stringify(state.refused)).slice(0, 4000), ...(state.tag ? { "if-none-match": state.tag } : {}) },
  })
  if (answer.status === 304) return
  if (!answer.ok) throw new Error(`the dashboard answered ${answer.status}`)
  const body: unknown = await answer.json()
  await Promise.race([keepOwn(body, live.list), new Promise((r) => setTimeout(r, PICTURES).unref())]).catch((error) => say("pictures_not_kept", { reason: (error as Error).message }))
  use(body)
  live.from = "dashboard"
  state.tag = answer.headers.get("etag") ?? undefined
  // For a restart while the dashboard is away. Written beside the old copy first, so a stop halfway leaves a whole one.
  if (copy) try { await writeFile(`${copy}.new`, JSON.stringify(body)); await rename(`${copy}.new`, copy) } catch (error) { say("settings_copy_failed", { reason: (error as Error).message }) }
}

export async function follow() {
  const { SETTINGS_URL: url, SETTINGS_KEY: key, SETTINGS_COPY: copy } = process.env
  if (!url || !key) return
  const round = async () => {
    try { await ask(url, key); return true } catch (error) { say("settings_unavailable", { reason: (error as Error).message }); return false }
  }
  // Whoever looks at a draft wants the one just saved, not the one of 15 seconds ago. One question at a time, and one more waiting at most. A slow dashboard gives them the draft from before.
  let running: Promise<unknown> = Promise.resolve(), queued: Promise<unknown> | undefined
  live.refresh = () => Promise.race([queued ??= running.then(() => { queued = undefined; return (running = round()) }), new Promise((r) => setTimeout(r, 2000).unref())])
  const next = () => void setTimeout(() => void round().finally(next), EVERY).unref()
  if (!(await round()) && copy) try { use(JSON.parse(await readFile(copy, "utf8"))); live.from = "copy" } catch { /* no copy yet: the file's records serve */ }
  next()
}

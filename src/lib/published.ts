import { readFile, rename, writeFile } from "node:fs/promises"
import { z } from "zod"
import { fromFile, live, parseStorefronts, type Storefront, storefrontSchema } from "./config"
import { previewId } from "./preview"

/**
 * Shop records published from the operator dashboard. The shop never waits for the dashboard and
 * never depends on it: it starts from its file, asks every few seconds, and keeps what it has when
 * the dashboard is away or sends something that doesn't fit. Without SETTINGS_URL, nothing here runs.
 */
const EVERY = 15_000, PATIENCE = 5_000
const answerSchema = z.object({ storefronts: z.array(z.unknown()), drafts: z.array(z.unknown()).default([]) })
export type Answer = z.infer<typeof answerSchema>

const idOf = (raw: unknown) => String((raw as { id?: unknown } | null)?.id ?? "")
const reasonOf = (error: unknown) => (error instanceof z.ZodError ? error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : (error as Error).message).slice(0, 300)

/** A shop whose keys this server doesn't have would answer every visitor with an error. */
function needsKeys(s: Storefront) {
  const names = [s.medusa.urlEnv, s.medusa.publishableKeyEnv, s.medusa.customerKeyEnv, s.edgeKeyEnv, s.signIn?.privateKeyEnv]
  const missing = names.filter((n) => n && !process.env[n])
  if (missing.length) throw new Error(`This server has no value for ${missing.join(", ")}`)
}
/** A draft can be looked at, never bought from, signed in to or found by a search engine. */
export function asPreview(s: Storefront, origin: string): Storefront {
  return { ...s, id: previewId(s.id), preview: true, publicOrigin: origin, publicPath: `/${s.id}`, hosts: [new URL(origin).host], edgeKeyEnv: undefined, checkoutCountries: [], payments: [], signIn: undefined,
    seo: { ...s.seo, indexedCountries: [] }, media: { ...s.media, offline: false } }
}

/** One bad record never holds back the others, and never takes a working shop away. */
export function merge(file: Storefront[], now: Storefront[], answer: Answer, previewOrigin?: string) {
  const refused: Record<string, string> = {}
  let list = file
  const put = (s: Storefront) => { list = parseStorefronts([...list.filter((x) => x.id !== s.id), s]) }
  for (const raw of answer.storefronts) {
    const id = idOf(raw)
    try {
      const s = storefrontSchema.parse({ ...(raw as object), preview: false })
      needsKeys(s)
      put(s)
    } catch (error) {
      refused[id] = reasonOf(error)
      const had = now.find((s) => s.id === id && !s.preview)
      try { if (had) put(had) } catch { /* its address went to another shop: the file's record stays */ }
    }
  }
  if (previewOrigin) for (const raw of answer.drafts) {
    const id = idOf(raw)
    try { const s = asPreview(storefrontSchema.parse(raw), previewOrigin); needsKeys(s); put(s) } catch (error) { refused[previewId(id)] = reasonOf(error) }
  }
  return { list, refused }
}

type State = { tag?: string; refused: Record<string, string>; said?: string }
const state: State = { refused: {} }
const say = (event: string, more: object) => { const line = JSON.stringify({ event, ...more }); if (line !== state.said) console.error(line); state.said = line }

function use(raw: unknown) {
  const { list, refused } = merge(fromFile(), live.list ?? [], answerSchema.parse(raw), process.env.PREVIEW_ORIGIN)
  live.list = list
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
  const next = () => void setTimeout(() => void round().finally(next), EVERY).unref()
  if (!(await round()) && copy) try { use(JSON.parse(await readFile(copy, "utf8"))); live.from = "copy" } catch { /* no copy yet: the file's records serve */ }
  next()
}

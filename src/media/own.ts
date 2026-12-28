import { createHash } from "node:crypto"
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { KEPT } from "@/settings/picture"

/**
 * The shop's copies of the pictures staff gave the dashboard. Each is named after its content, so a
 * copy never goes stale and a wrong one is never kept. They stand beside SETTINGS_COPY, and a shop
 * that has them needs no dashboard to show them.
 */
const PATIENCE = 8_000, MOST_BYTES = 12_000_000, AT_ONCE = 4, DAY = 86_400_000
const folder = () => join(process.env.SETTINGS_COPY ? dirname(process.env.SETTINGS_COPY) : tmpdir(), "shop-pictures")
const hashOf = (source: string) => KEPT.exec(source)?.[1]
const fits = (hash: string, bytes: Buffer) => createHash("sha256").update(bytes).digest("hex") === hash

async function fetchOwn(hash: string): Promise<Buffer> {
  const { SETTINGS_URL: url, SETTINGS_KEY: key } = process.env
  if (!url || !key) throw new Error("This server has no dashboard to ask for the picture")
  const answer = await fetch(new URL(`/pictures/${hash}`, url), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(PATIENCE), headers: { authorization: `Bearer ${key}` } })
  if (!answer.ok) throw new Error(`The dashboard answered ${answer.status}`)
  if (Number(answer.headers.get("content-length") ?? 0) > MOST_BYTES) throw new Error("The picture is too large")
  const bytes = Buffer.from(await answer.arrayBuffer())
  if (!fits(hash, bytes)) throw new Error("The dashboard sent another picture")
  // Two servers in one folder may write at the same moment: each writes beside it, and the last one wins with the same bytes.
  try { await mkdir(folder(), { recursive: true }); const part = join(folder(), `${hash}.${process.pid}.new`); await writeFile(part, bytes); await rename(part, join(folder(), hash)) } catch (error) { console.error(JSON.stringify({ event: "picture_not_kept", reason: (error as Error).message })) }
  return bytes
}
export async function readOwn(source: string): Promise<Buffer> {
  const hash = hashOf(source)
  if (!hash) throw new Error("Not a picture from the dashboard")
  const kept = await readFile(join(folder(), hash)).catch(() => null)
  return kept && fits(hash, kept) ? kept : fetchOwn(hash)
}

const named = (settings: unknown) => new Set([...JSON.stringify(settings ?? null).matchAll(/own:\/\/\/([0-9a-f]{64})\//g)].map((m) => m[1]!))
const fetchAll = (missing: string[]) => Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let h = missing.shift(); h; h = missing.shift()) await fetchOwn(h).catch((error) => console.error(JSON.stringify({ event: "picture_not_fetched", reason: (error as Error).message }))) }))
/** What `keepOwn` does, for one shop's record, on a server that hasn't all of them and so can't know which pictures nobody shows. What it names is marked as shown today. */
export async function keepShown(settings: unknown) {
  const missing: string[] = [], day = new Date()
  await Promise.all([...named(settings)].map(async (h) => {
    const path = join(folder(), h), at = await stat(path).catch(() => null)
    if (!at) missing.push(h)
    else if (Date.now() - at.mtimeMs > DAY) await utimes(path, day, day).catch(() => {})
  }))
  await fetchAll(missing)
}
/** Lets go of pictures that no record named for 30 days. One that is still needed is fetched again when a page shows it. */
export async function sweepOwn() {
  for (const file of await readdir(folder()).catch(() => [] as string[])) {
    const path = join(folder(), file), at = await stat(path).catch(() => null)
    if (at && Date.now() - at.mtimeMs > 30 * DAY) await rm(path, { force: true })
  }
}
/** Fetches what new settings show before customers see them. One that fails is asked for again when a page needs it. */
export async function keepOwn(settings: unknown, alsoShown: unknown) {
  const wanted = named(settings), had = new Set(await readdir(folder()).catch(() => [] as string[]))
  const missing = [...wanted].filter((h) => !had.has(h))
  await fetchAll(missing)
  // What no shop shows any more goes after a day. By then no kept page names it.
  const shown = named(alsoShown)
  for (const file of had) if (!wanted.has(file) && !shown.has(file)) {
    const path = join(folder(), file), at = await stat(path).catch(() => null)
    if (at && Date.now() - at.mtimeMs > DAY) await rm(path, { force: true })
  }
}

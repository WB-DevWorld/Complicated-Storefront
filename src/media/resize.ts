import { createHash } from "node:crypto"
import sharp from "sharp"
import { KEPT } from "@/settings/picture"
import { WIDTHS } from "./address"
import { Gone } from "./gone"
import { madeHow } from "./made-how"
import { readOwn } from "./own"

const MOST_BYTES = 25_000_000
const KEEP_BYTES = 64_000_000
const AT_ONCE = 3
/** More pictures than this never wait at one time, unless somebody asks for them on purpose. */
const MOST_WAITING = 300

/** A copy is shown for this long before its own site is asked whether the picture is still there. */
export const ASK_AGAIN = 86_400_000
/** While that site does not answer, a copy stays, for this long at most. */
const WITHOUT_ANSWER = 7 * ASK_AGAIN, PAUSE = 300_000

/** `body` is missing when whoever asks already holds this very copy. */
export type Copy = { tag: string; body?: Buffer }
type Kept = { tag: string; body: Buffer; ask: number; seen: number }
const kept = new Map<string, Kept>()
let keptBytes = 0
const making = new Map<string, Promise<Copy>>()
let running = 0
const queue: (() => void)[] = []

async function turn<T>(work: () => Promise<T>): Promise<T> {
  if (queue.length >= MOST_WAITING) throw new Error("Too many pictures wait")
  if (running >= AT_ONCE) await new Promise<void>((go) => queue.push(go))
  else running++
  try { return await work() } finally {
    const next = queue.shift()
    if (next) next(); else running--
  }
}

const tagOf = (width: number, version: string) => `"${createHash("sha256").update(`${width} ${version}`).digest("base64url").slice(0, 22)}"`

/** The picture's file, or only its tag when that is `held`. The tag says which version of the original a copy was made from. */
async function download(source: string, width: number, held?: string): Promise<{ tag: string; file?: Buffer }> {
  if (KEPT.test(source)) {
    const file = await readOwn(source), tag = tagOf(width, source)
    return tag === held ? { tag } : { tag, file }
  }
  // No redirects: they could lead away from the sites the shop's record names.
  const answer = await fetch(source, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000), headers: { accept: "image/*" } })
  if (answer.status === 404 || answer.status === 410) throw new Gone()
  if (!answer.ok || !answer.body) throw new Error(`The picture's site answered ${answer.status}`)
  const version = answer.headers.get("etag") ?? answer.headers.get("last-modified")
  if (version && held === tagOf(width, version)) { await answer.body.cancel(); return { tag: held } }
  const parts: Uint8Array[] = []
  let size = 0
  for await (const part of answer.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.length
    if (size > MOST_BYTES) throw new Error("The picture is too large")
    parts.push(part)
  }
  const file = Buffer.concat(parts), tag = tagOf(width, version ?? createHash("sha256").update(file).digest("hex"))
  return tag === held ? { tag } : { tag, file }
}

async function make(source: string, width: number, held?: string): Promise<Copy> {
  const { tag, file } = await download(source, width, held)
  if (!file) return { tag }
  const image = sharp(file, { limitInputPixels: 60_000_000, autoOrient: true })
  const { format, xmp } = await image.metadata()
  // An SVG can hold links and scripts. Only photographs and drawings made of pixels are read.
  if (!format || !["jpeg", "png", "webp", "gif", "heif", "tiff"].includes(format)) throw new Error("Not a picture we resize")
  // A clear background becomes white, as in the Bridge's own copies.
  const made = madeHow(xmp, file)
  if (made) image.withXmp(made)
  const body = await image.flatten({ background: "#ffffff" }).resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).timeout({ seconds: 10 }).toBuffer()
  return { tag, body }
}

function drop(key: string) { const old = kept.get(key); if (old) { kept.delete(key); keptBytes -= old.body.length } }
function keep(key: string, tag: string, body: Buffer) {
  const now = Date.now()
  drop(key); kept.set(key, { tag, body, ask: now + ASK_AGAIN, seen: now }); keptBytes += body.length
  for (const k of kept.keys()) { if (keptBytes <= KEEP_BYTES) break; drop(k) }
}

/**
 * A smaller WebP copy. Recent ones stay in memory; the CDN in front keeps the rest. `held` is the tag of
 * the copy that whoever asks already has: when it is still right, nothing is downloaded or made again.
 */
export async function resized(source: string, width: number, held?: string): Promise<Copy> {
  const key = `${width} ${source}`, had = kept.get(key)
  if (had && Date.now() < had.ask) { kept.delete(key); kept.set(key, had); return had }
  // Everybody who asks for one picture shares one download, whatever tag each brings. Whoever learns only that
  // somebody else's copy is still right asks once more, without a tag.
  const busy = making.get(key)
  if (busy) { const made = await busy; return made.body || made.tag === held ? made : resized(source, width) }
  const mine = had?.tag ?? held
  const work = turn(() => make(source, width, mine)).then((made) => {
    if (made.body) keep(key, made.tag, made.body)
    else if (had) { keep(key, had.tag, had.body); return had }
    return made
  }, (error) => {
    if (error instanceof Gone) for (const w of WIDTHS) drop(`${w} ${source}`)
    else if (had && Date.now() - had.seen < WITHOUT_ANSWER) { had.ask = Date.now() + PAUSE; return had }
    throw error
  }).finally(() => making.delete(key))
  making.set(key, work)
  return work
}

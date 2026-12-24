import sharp from "sharp"
import { OWN } from "@/settings/picture"
import { readOwn } from "./own"

const MOST_BYTES = 25_000_000
const KEEP_BYTES = 64_000_000
const AT_ONCE = 3

const kept = new Map<string, Buffer>()
let keptBytes = 0
const making = new Map<string, Promise<Buffer>>()
let running = 0
const queue: (() => void)[] = []

async function turn<T>(work: () => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) await new Promise<void>((go) => queue.push(go))
  else running++
  try { return await work() } finally {
    const next = queue.shift()
    if (next) next(); else running--
  }
}

async function download(source: string): Promise<Buffer> {
  if (OWN.test(source)) return readOwn(source)
  // No redirects: they could lead away from the sites the shop's record names.
  const answer = await fetch(source, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000), headers: { accept: "image/*" } })
  if (!answer.ok || !answer.body) throw new Error(`The picture's site answered ${answer.status}`)
  const parts: Uint8Array[] = []
  let size = 0
  for await (const part of answer.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.length
    if (size > MOST_BYTES) throw new Error("The picture is too large")
    parts.push(part)
  }
  return Buffer.concat(parts)
}

/**
 * What a picture says about how it was made, such as "made with AI". Google wants shops to keep it. Only that one word
 * from the trade's own list is taken over: the rest of a photo's hidden data can hold a place or a name.
 */
export function madeHow(xmp: Buffer | undefined) {
  const word = xmp && /DigitalSourceType(?:\s+rdf:resource)?(?:\s*=\s*["']|>)\s*https?:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\/([A-Za-z]{1,60})\s*["'<]/.exec(xmp.toString("utf8"))?.[1]
  return word && `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/${word}"/></rdf:RDF></x:xmpmeta>`
}

async function make(source: string, width: number) {
  const image = sharp(await download(source), { limitInputPixels: 60_000_000, autoOrient: true })
  const { format, xmp } = await image.metadata()
  // An SVG can hold links and scripts. Only photographs and drawings made of pixels are read.
  if (!format || !["jpeg", "png", "webp", "gif", "heif", "tiff"].includes(format)) throw new Error("Not a picture we resize")
  // A clear background becomes white, as in the Bridge's own copies.
  const made = madeHow(xmp)
  if (made) image.withXmp(made)
  return image.flatten({ background: "#ffffff" }).resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).timeout({ seconds: 10 }).toBuffer()
}

/** A smaller WebP copy. Recent ones stay in memory; the CDN in front keeps the rest. */
export async function resized(source: string, width: number): Promise<Buffer> {
  const key = `${width} ${source}`
  const had = kept.get(key)
  if (had) { kept.delete(key); kept.set(key, had); return had }
  const busy = making.get(key)
  if (busy) return busy
  const work = turn(() => make(source, width)).then((made) => {
    kept.set(key, made); keptBytes += made.length
    for (const [k, v] of kept) { if (keptBytes <= KEEP_BYTES) break; kept.delete(k); keptBytes -= v.length }
    return made
  }).finally(() => making.delete(key))
  making.set(key, work)
  return work
}

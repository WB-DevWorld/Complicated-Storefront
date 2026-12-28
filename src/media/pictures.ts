import { z } from "zod"
import type { Language, Storefront } from "@/lib/config"
import { KEPT, OWN } from "@/settings/picture"
import { drawnPath, mayResize, resizedPath, resizedUrl, WIDTHS } from "./address"

/** A picture ready for a page: every size it comes in. */
export type Shown = { src: string; srcSet?: string; width?: number; height?: number; alt?: string }
type Held = { thumbnail?: string | null; images?: { url: string }[] | null; metadata?: Record<string, unknown> | null }

const web = z.url({ protocol: /^https?$/ })
// What the Commerce Bridge writes when its picture store is on (docs/PICTURE_STORE.md there).
const size = z.object({ url: web, width: z.number().positive(), height: z.number().positive() })
const stored = z.object({ url: web, sizes: z.array(size).catch([]), alt: z.string().optional().catch(undefined) })
type Stored = z.infer<typeof stored>
const list = <T,>(of: z.ZodType<T>, value: unknown): T[] | undefined =>
  Array.isArray(value) ? value.flatMap((v) => { const r = of.safeParse(v); return r.success ? [r.data] : [] }) : undefined

/** `away`: on a page of another shop, which may have another host, so with the full address. */
export function show(shop: Storefront, picture: string | Stored, away = false): Shown {
  const p: Stored = typeof picture === "string" ? { url: picture, sizes: [] } : picture
  const last = p.sizes.at(-1)
  if (last) return { src: last.url, srcSet: p.sizes.map((s) => `${s.url} ${s.width}w`).join(", "), width: last.width, height: last.height, alt: p.alt }
  if (!mayResize(shop, p.url)) return { src: p.url, alt: p.alt }
  const at = away ? resizedUrl : resizedPath
  return { src: at(shop, 960, p.url), srcSet: WIDTHS.map((w) => `${at(shop, w, p.url)} ${w}w`).join(", "), alt: p.alt }
}

/** A picture from the dashboard, whose size is known. No size is offered beyond the original. */
export function showOwn(shop: Storefront, source: string): Shown {
  const known = OWN.exec(source)
  if (!known) return { src: drawnPath(shop, source) ?? source }
  const width = Number(known[2]), height = Number(known[3]), longest = Math.max(width, height)
  // The resizer fits a picture in a square, so a tall one comes out narrower than the size's name.
  const sizes = WIDTHS.filter((w, i) => i === 0 || WIDTHS[i - 1]! < longest).map((w) => ({ w, real: Math.round(width * Math.min(1, w / longest)) }))
  const middle = sizes.findLast((s) => s.w <= 960)!
  return { src: resizedPath(shop, middle.w, source), srcSet: sizes.map((s) => `${resizedPath(shop, s.w, source)} ${s.real}w`).join(", "), width, height }
}

/** The picture staff chose for a category, a collection or a brand, or else the first one of a product in it. `alt` is empty where they gave no words. */
export function pictureFor(shop: Storefront, lang: Language, kind: "category" | "collection" | "brand", handle: string, example?: Held | null): Shown | undefined {
  const own = shop.content.pictures.find((p) => p.kind === kind && p.handle === handle)?.picture
  if (own) return { ...showOwn(shop, own.src), alt: own.alt[lang] ?? own.alt[shop.defaultLanguage] ?? "" }
  return example ? picturesOf(example, null, shop)[0] : undefined
}

/**
 * The pictures to show, first one first: this shop's own choice when the PIM made one, and the
 * chosen colour's or size's own when it has some. Empty when there are none.
 */
export function picturesOf(product: Held, variant: { id?: string; metadata?: Record<string, unknown> | null } | null | undefined, shop: Storefront): Shown[] {
  const { fieldPrefix, salesChannelId } = shop.media
  const field = (from: Record<string, unknown> | null | undefined, name: string) => (fieldPrefix ? from?.[`${fieldPrefix}_${name}`] : undefined)
  const channels = field(product.metadata, "media_by_channel") as Record<string, Record<string, unknown>> | null | undefined
  const chosen = salesChannelId ? list(stored, field(channels?.[salesChannelId], "pictures")) : undefined
  const sizes = new Map((list(stored, field(product.metadata, "pictures")) ?? []).map((p) => [p.url, p]))
  // What each picture shows, sent beside plain addresses while the Bridge's picture store is off.
  const said = field(product.metadata, "picture_words") as Record<string, unknown> | null | undefined
  const altOf = (u: string) => { const words = said && Object.hasOwn(said, u) ? said[u] : undefined; return typeof words === "string" && words.trim() ? words.trim() : undefined }
  const images = (product.images ?? []).map((i) => i.url)
  const plain = images.length ? images : product.thumbnail ? [product.thumbnail] : []
  // The first picture is Medusa's thumbnail, whatever order the others came in.
  if (product.thumbnail && plain.includes(product.thumbnail)) plain.unshift(...plain.splice(plain.indexOf(product.thumbnail), 1))
  const all = chosen ?? plain.filter((u) => web.safeParse(u).success || KEPT.test(u)).map((u): Stored => sizes.get(u) ?? { url: u, sizes: [], alt: altOf(u) })
  const own = list(web, field(variant?.metadata, "variant_pictures")) ?? []
  const ofVariant = own.flatMap((u) => all.find((p) => p.url === u) ?? [])
  return (ofVariant.length ? ofVariant : all).map((p) => show(shop, p))
}

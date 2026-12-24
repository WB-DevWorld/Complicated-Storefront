import { isolateObjectProperty, type Payload, type PayloadRequest } from "payload"
import { z } from "zod"
import { parseStorefronts, type Storefront } from "@/lib/config"
import { previewId, previewPass } from "@/lib/preview"
import { idOf, isOwner, refuse } from "./access"
import { complete, ownersPart, toRecord } from "./record"

/** Everything the shop is told: what is public, and the latest drafts for the preview address. */
type Ask = { payload: Payload; req?: PayloadRequest; draft: boolean; shop?: unknown }
async function records({ payload, req, draft, shop }: Ask) {
  // Reading writes its own language into the request. Without a copy, the change under way would then be saved in "all".
  if (req) req = isolateObjectProperty(req, ["locale", "fallbackLocale", "context"])
  const common = { locale: "all" as const, depth: 0, pagination: false, draft, overrideAccess: true, req }
  const onlyPublic = draft ? [] : [{ _status: { equals: "published" } }]
  const [shops, pages] = [
    await payload.find({ collection: "shops", ...common, sort: "key", where: { and: [...onlyPublic, ...(shop ? [{ id: { equals: shop } }] : [])] } }),
    await payload.find({ collection: "pages", ...common, sort: "name", where: { and: [...onlyPublic, ...(shop ? [{ shop: { equals: shop } }] : [])] } }),
  ]
  // The pages of a shop are found by its number, so one shop's words can't end up in another's record.
  return shops.docs.map((s) => ({ shop: s.id, record: complete(toRecord(s, pages.docs.filter((p) => idOf(p.shop) === s.id))) }))
}
export async function published(payload: Payload) {
  const [open, drafts] = [await records({ payload, draft: false }), await records({ payload, draft: true })]
  return { storefronts: open.map((x) => x.record), drafts: drafts.map((x) => x.record) }
}

const plainly = (error: unknown) => {
  if (!(error instanceof z.ZodError)) return (error as Error).message
  return error.issues.slice(0, 5).map((i) => `${i.path.slice(1).join(" › ")}: ${i.message}`).join(". ")
}
/** Before a change: what is public now, for `check` to compare with. */
export async function remember(req: PayloadRequest, shop: unknown) {
  const now = shop ? (await records({ payload: req.payload, req, draft: false, shop }))[0]?.record : undefined
  req.context.wasPublic = now
}
/**
 * After a change and before it is final: reads what is about to be public the way the shop will.
 * An error here undoes the whole change, because it happens inside the database's transaction.
 */
export async function check(req: PayloadRequest, shop: unknown) {
  const all = await records({ payload: req.payload, req, draft: false })
  const mine = all.find((x) => x.shop === shop)?.record, before = req.context.wasPublic as typeof mine
  if (!mine) return
  if (req.user && !isOwner(req.user) && (!before || ownersPart(before) !== ownersPart(mine)))
    refuse(before ? "This draft also changes addresses, countries, payments or connections. Only the platform owner can publish it." : "The platform owner publishes a shop the first time.")
  try { parseStorefronts([mine]) } catch (error) { refuse(`Not published. ${plainly(error)}`, 400) }
  const others: Storefront[] = all.filter((x) => x.shop !== shop).flatMap((x) => { try { return parseStorefronts([x.record]) } catch { return [] } })
  try { parseStorefronts([...others, mine]) } catch (error) { refuse(`Not published. ${plainly(error)}`, 400) }
}

/** What the shop's servers said the last time they asked. In memory: after a restart they say it again within seconds. */
type Heard = { at?: number; refused: Record<string, string> }
export const heard = ((globalThis as { __heard?: Heard }).__heard ??= { refused: {} })

const HOURS = 8
export function previewLink(key: string, tail = "") {
  const origin = process.env.PREVIEW_ORIGIN
  return origin && process.env.SETTINGS_KEY ? `${origin}/${key}${tail}?preview=${previewPass(previewId(key), Date.now() + HOURS * 3_600_000)}` : null
}

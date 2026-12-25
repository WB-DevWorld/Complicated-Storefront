import type { Endpoint } from "payload"
import { inShopsWith } from "./access"
import { READS } from "./permissions"
import { listsOf } from "./publish"

/** Where a link in a shop can go: its pages, its articles, and its lists of products. For the menus beside the link fields. */
export type Places = { pages: Place[]; articles: Place[]; lists: Record<"category" | "collection" | "brand", { handle: string; name: string }[]> | null }
type Place = { name: string; title: string; open: boolean }
export const places: Endpoint = {
  path: "/:id/places", method: "get",
  handler: async (req) => {
    const none = (status: number) => new Response(null, { status })
    if (!req.user) return none(401)
    const id = Number(req.routeParams?.id)
    if (!Number.isSafeInteger(id) || !(await inShopsWith("id", READS)({ req }))) return none(404)
    const mine = { depth: 0, overrideAccess: false, req } as const
    const [shop] = (await req.payload.find({ ...mine, collection: "shops", where: { id: { equals: id } }, limit: 1, draft: true, select: { key: true } })).docs
    if (!shop) return none(404)
    const texts = { ...mine, where: { shop: { equals: id } }, draft: true, limit: 500, sort: "name", locale: "all" as const, select: { name: true, title: true, _status: true } as const }
    const pages = await req.payload.find({ ...texts, collection: "pages" }), articles = await req.payload.find({ ...texts, collection: "articles" })
    const plain = (docs: { name?: string | null; title?: unknown; _status?: string | null }[]): Place[] => docs.flatMap((d) => (d.name ? [{ name: d.name, title: Object.values((d.title ?? {}) as Record<string, string>).find(Boolean) ?? d.name, open: d._status === "published" }] : []))
    return Response.json({ pages: plain(pages.docs), articles: plain(articles.docs), lists: await listsOf(shop.key!) } satisfies Places, { headers: { "cache-control": "no-store" } })
  },
}

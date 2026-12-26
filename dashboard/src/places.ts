import type { Endpoint } from "payload"
import { inShopsWith } from "./access"
import { READS } from "./permissions"
import { listsOf, productsIn, productsOf } from "./publish"
import { spokenIn } from "./record"

/** Where a link in a shop can go: its pages, its articles and their topics, and its lists of products. For the menus beside the link fields. */
export type Places = { /** Its name and the address customers see. */ shop: string; address: string | null; /** Those its customers read. */ languages: ("en" | "fr")[]; pages: Place[]; articles: Place[]; topics: Place[]; lists: Record<"category" | "collection" | "brand", { handle: string; name: string; /** A category below another one. */ under?: boolean }[]> | null; /** The links in the shop's own form, which a menu takes the place of. */ now: Record<"menu" | "footer", { label: Said; to: string }[]> }
type Said = Partial<Record<"en" | "fr", string>>
type Place = { name: string; title: string; /** In each language it has. */ titles: Said; open: boolean }
export const places: Endpoint = {
  path: "/:id/places", method: "get",
  handler: async (req) => {
    const none = (status: number) => new Response(null, { status })
    if (!req.user) return none(401)
    const id = Number(req.routeParams?.id)
    if (!Number.isSafeInteger(id) || !(await inShopsWith("id", READS)({ req }))) return none(404)
    const mine = { depth: 0, overrideAccess: false, req } as const
    const [shop] = (await req.payload.find({ ...mine, collection: "shops", where: { id: { equals: id } }, limit: 1, draft: true, locale: "all", select: { key: true, name: true, address: { publicOrigin: true, publicPath: true }, selling: { languages: true, countryLanguages: true }, content: { menu: true, footer: true } } })).docs
    if (!shop) return none(404)
    const texts = { ...mine, where: { shop: { equals: id } }, draft: true, limit: 500, sort: "name", locale: "all" as const, select: { name: true, title: true, _status: true } as const }
    const pages = await req.payload.find({ ...texts, collection: "pages" }), articles = await req.payload.find({ ...texts, collection: "articles" })
    const topics = await req.payload.find({ ...mine, collection: "topics", where: { shop: { equals: id } }, limit: 100, sort: "name", locale: "all", select: { name: true, title: true } })
    const plain = (docs: { name?: string | null; title?: unknown; _status?: string | null }[]): Place[] => docs.flatMap((d) => (d.name ? [{ name: d.name, title: Object.values((d.title ?? {}) as Said).find(Boolean) ?? d.name, titles: (d.title ?? {}) as Said, open: d._status === "published" }] : []))
    const old = (list: unknown) => ((list ?? []) as { label?: Said | null; to?: string | null }[]).flatMap((l) => (l.to ? [{ label: l.label ?? {}, to: l.to }] : [])), { menu, footer } = (shop.content ?? {}) as { menu?: unknown; footer?: unknown }
    const languages = (["en", "fr"] as const).filter((l) => spokenIn((shop.selling ?? {}) as never).includes(l))
    return Response.json({ shop: shop.name ?? "", address: shop.address?.publicOrigin ? shop.address.publicOrigin + (shop.address.publicPath ?? "") : null, languages: languages.length ? languages : ["en"], pages: plain(pages.docs), articles: plain(articles.docs), topics: plain(topics.docs).map((t) => ({ ...t, open: true })), lists: await listsOf(shop.key!), now: { menu: old(menu), footer: old(footer) } } satisfies Places, { headers: { "cache-control": "no-store" } })
  },
}

/** Products of the shop by a word, for the menus in the forms: their names and the last part of their addresses. */
export const findProducts: Endpoint = {
  path: "/:id/find-products", method: "get",
  handler: async (req) => {
    const none = (status: number) => new Response(null, { status })
    if (!req.user) return none(401)
    const id = Number(req.routeParams?.id), q = String(req.query?.q ?? "").trim().slice(0, 100)
    if (!Number.isSafeInteger(id) || !(await inShopsWith("id", READS)({ req }))) return none(404)
    const [shop] = (await req.payload.find({ depth: 0, overrideAccess: false, req, collection: "shops", where: { id: { equals: id } }, limit: 1, draft: true, select: { key: true } })).docs
    if (!shop) return none(404)
    return Response.json({ products: q ? await productsIn(shop.key!, q) : [] }, { headers: { "cache-control": "no-store" } })
  },
}

/** A few products of the shop that fit some words, for a link to one of them. The shop's own search answers. */
export type FoundProducts = { products: { name: string; to: string }[] | null }
export const linkProducts: Endpoint = {
  path: "/:id/find", method: "get",
  handler: async (req) => {
    const none = (status: number) => new Response(null, { status }), id = Number(req.routeParams?.id)
    if (!req.user) return none(401)
    if (!Number.isSafeInteger(id) || !(await inShopsWith("id", READS)({ req }))) return none(404)
    const [shop] = (await req.payload.find({ collection: "shops", depth: 0, overrideAccess: false, req, where: { id: { equals: id } }, limit: 1, draft: true })).docs
    if (!shop) return none(404)
    const words = String(req.query?.q ?? "").trim().slice(0, 100)
    return Response.json({ products: words.length < 2 ? [] : await productsOf(shop as never, words) } satisfies FoundProducts, { headers: { "cache-control": "no-store" } })
  },
}

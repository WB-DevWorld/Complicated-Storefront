import { sql } from "@payloadcms/db-postgres"
import type { Endpoint } from "payload"
import { sees } from "./access"
import { shutShops } from "./brands"
import { note } from "./history"
import { rowsIn, worksIn } from "./people"
import { published } from "./publish"
import { conversations } from "./requests"
import { lastEnd, madeRoles, roleIn } from "./rights"
import { SEEN } from "./totals"
import { SEEING, wantsOf } from "./wants"

/**
 * One shop's own data in one file, for a brand that leaves or wants its own copy. Orders and customers
 * aren't in it: Medusa has those. Nothing in it opens anything: what connects the shop to other
 * systems is taken out, and so is every field whose name says it is, or names, a key.
 */
const LOCKS = /(key|keys|env|secret|token|password|receipt)$/i, CONNECTS = new Set(["medusa", "signIn", "newsletter", "tokenHash"])
export function withoutKeys<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutKeys) as T
  if (!value || typeof value !== "object" || value instanceof Date) return value
  return Object.fromEntries(Object.entries(value).filter(([k]) => !CONNECTS.has(k) && !LOCKS.test(k)).map(([k, v]) => [k, withoutKeys(v)])) as T
}
type Db = { execute: (query: unknown) => Promise<{ rows: Record<string, unknown>[] }> }

export const leaving: Endpoint = {
  path: "/:id/export", method: "get",
  handler: async (req) => {
    const { payload, user } = req, id = Number(req.routeParams?.id)
    if (!user) return new Response(null, { status: 401 })
    if (!Number.isSafeInteger(id) || !sees(user, id, "data.download")) return new Response(null, { status: 404 })
    const all = { depth: 0, pagination: false, overrideAccess: true } as const, mine = { ...all, where: { shop: { equals: id } } }
    const [shop] = (await payload.find({ ...all, collection: "shops", draft: true, where: { id: { equals: id } } })).docs
    if (!shop) return new Response(null, { status: 404 })
    const texts = { ...mine, draft: true, locale: "all", sort: "name" } as const
    const [records, pages, articles, topics, menus, pictures, reviews, history, referrers, staff, shut] = [await published(payload), await payload.find({ ...texts, collection: "pages" }), await payload.find({ ...texts, collection: "articles" }), await payload.find({ ...mine, collection: "topics", locale: "all", sort: "name" }), await payload.find({ ...texts, collection: "menus" }),
      await payload.find({ ...mine, collection: "pictures", locale: "all", sort: "id" }), await payload.find({ ...mine, collection: "reviews", sort: "said" }), await payload.find({ ...mine, collection: "history", sort: "createdAt" }), await payload.find({ ...mine, collection: "referrers", sort: "code" }), await worksIn(payload, id), await shutShops(payload)]
    // Searches that few people made stay out, as on the page with the numbers: one could be a person's name.
    const { rows: totals } = await (payload.db as unknown as { drizzle: Db }).drizzle.execute(sql`select day, country, kind, name, count::float8 count from total_rows t where shop_id = ${id}
      and (kind <> 'words' or (select sum(count) from total_rows w where w.shop_id = t.shop_id and w.kind = 'words' and w.name = t.name) >= ${SEEN}) order by day, country, kind, name`)
    const made = await madeRoles(payload, [id])
    const text = (d: Record<string, unknown>) => Object.fromEntries(["name", "title", "description", "searchTitle", "share", "body", "parts", "products", "former", "from", "until", "date", "updated", "author", "hidden", "remark", "createdAt", "updatedAt"].filter((k) => d[k] !== undefined).map((k) => [k, d[k]]))
    const of = (list: { id: string }[]) => { const r = list.find((x) => x.id === shop.key); return r ? withoutKeys(r) : null }
    const file = {
      about: "One shop's own data. Pictures are addresses: open them while you can still sign in. Orders, the list of customers, products and prices are not here.",
      made: new Date().toISOString(), shop: { name: shop.name, id: shop.key, closed: shut.has(id) },
      record: of(records.storefronts), draft: of(records.drafts),
      pages: pages.docs.map((d) => ({ ...text(d as never), public: d._status === "published" })), articles: articles.docs.map((d) => ({ ...text(d as never), public: d._status === "published" })),
      topics: topics.docs.map((d) => text(d as never)),
      menus: menus.docs.map(({ name, place, screens, order, title, items, _status }) => ({ name, place, screens, order, title, items, public: _status === "published" })),
      pictures: pictures.docs.map((p) => ({ title: p.title, width: p.width, height: p.height, address: `${process.env.DASHBOARD_ORIGIN}/api/pictures/file/${p.filename}` })),
      reviews: reviews.docs.map((r) => ({ product: r.product, title: r.title, stars: r.stars, words: r.words, name: r.name, language: r.lang, sent: r.said, state: r.state, reason: r.reason ?? null, answer: r.answer ?? null })),
      // Only for somebody who may read them on the page too.
      ...(sees(user, id, "support.answer") ? { requests: await conversations(payload, id), readyAnswers: (await payload.find({ ...mine, collection: "ready-answers", sort: "name" })).docs.map((a) => ({ name: a.name, words: a.words })) } : {}),
      referralPartners: referrers.docs.map((r) => ({ code: r.code, name: r.name, email: r.email ?? null, until: r.until ?? null, note: r.note ?? null, made: r.createdAt })),
      ...(sees(user, id, SEEING) ? { askedFor: (await Promise.all((["open", "over"] as const).map((view) => wantsOf(payload, user, id, { view, most: 10_000 })))).flatMap((x) => x.list.map(({ id: _, ...w }) => w)) } : {}),
      totals, history: history.docs.map((h) => ({ at: h.createdAt, who: h.who, what: h.what, words: h.words })),
      staff: staff.map((p) => ({ name: p.name, roles: rowsIn(p, id).map((r) => (r.role === "custom" ? roleIn(made, id, r.role, r.custom)?.name ?? r.role : r.role)), until: lastEnd(rowsIn(p, id)) })),
    }
    await note(req, { shop: id, what: "export", words: "Downloaded the shop's own data" })
    return new Response(JSON.stringify(file, null, 1), { headers: { "content-type": "application/json", "content-disposition": `attachment; filename="${shop.key}-${file.made.slice(0, 10)}.json"`, "cache-control": "no-store" } })
  },
}

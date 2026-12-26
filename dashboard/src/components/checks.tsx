import { staffName } from "../called"
import Link from "next/link"
import type { Payload } from "payload"
import { idOf, may, somewhere } from "../access"
import { ago } from "./when"

/** The texts that somebody finished and that wait for a person who may publish them. Only in the shops where this person may. */
export async function Checks({ payload, user }: { payload: Payload; user: unknown }) {
  if (!somewhere(user, "content.publish")) return null
  const ask = { draft: true, depth: 0, limit: 50, sort: "updatedAt", overrideAccess: false, user, where: { and: [{ ready: { equals: true } }, { _status: { equals: "draft" } }] }, select: { title: true, name: true, shop: true, updatedAt: true, remark: true } } as never
  const [pages, articles, shops] = await Promise.all([payload.find({ ...(ask as object), collection: "pages" }), payload.find({ ...(ask as object), collection: "articles" }), payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, overrideAccess: false, user: user as never, select: { name: true, called: true } })])
  const names = new Map(shops.docs.map((s) => [s.id as unknown, staffName(s)]))
  const all = [...pages.docs.map((d) => ({ ...d, kind: "pages" })), ...articles.docs.map((d) => ({ ...d, kind: "articles" }))].filter((d) => may(user, d.shop, "content.publish")).sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
  return all.length === 0 ? null : <section className="desk-last">
    <h2>Ready to be checked</h2>
    <ol>{all.map((d) => <li key={`${d.kind}${d.id}`}>
      <span className="desk-last__what">{d.kind === "pages" ? "Page" : "Article"}</span>
      <Link href={`/admin/collections/${d.kind}/${d.id}`}>{d.title || d.name || "No title yet"}</Link>
      <span className="desk-last__who">{[names.get(idOf(d.shop)), d.remark].filter(Boolean).join(": ")}</span>
      <time dateTime={d.updatedAt}>{ago(d.updatedAt)}</time>
    </li>)}</ol>
  </section>
}

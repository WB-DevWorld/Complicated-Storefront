import type { Payload } from "payload"
import type { Source } from "@/settings/measure"
import { reads } from "../totals"

/** How often each of a shop's own texts was opened, what brought people to it, and how often they went on to a product. */
export async function Reads({ payload, shop, days, country, names }: { payload: Payload; shop: number; days: number; country?: string; names: Record<Source, string> }) {
  const all = await reads(payload, shop, days, country)
  if (!all.length) return null
  // The caller has checked that the person may see this shop.
  const titles = new Map<string, { id: number; title: string }>()
  for (const collection of ["pages", "articles"] as const) for (const d of (await payload.find({ collection, where: { shop: { equals: shop } }, draft: true, depth: 0, pagination: false, overrideAccess: true, select: { name: true, title: true } })).docs) if (d.name) titles.set(`${collection}/${d.name}`, { id: d.id, title: d.title || d.name })
  const n = (x: number) => x.toLocaleString("en-GB")
  return <section><h2 style={{ fontSize: 18 }}>Pages and articles</h2>
    <table><thead><tr><th scope="col">Text</th><th scope="col">Opened</th><th scope="col">Visits that began there</th><th scope="col">From there to a product</th></tr></thead>
      <tbody>{all.map((r) => { const own = titles.get(r.name); return <tr key={r.name}>
        <th scope="row">{own ? <a href={`/admin/collections/${r.name.split("/")[0]}/${own.id}`}>{own.title}</a> : r.name}</th>
        <td>{n(r.reads)}</td><td>{n(r.landed.reduce((s, [, x]) => s + x, 0))}{r.landed.length > 0 && <small className="soft"> {r.landed.slice(0, 2).map(([s, x]) => `${names[s]}: ${n(x)}`).join(", ")}</small>}</td><td>{n(r.led)}</td>
      </tr> })}</tbody></table>
    <p className="soft">A text keeps its numbers under the name it had then. Compare “Search engines” and “AI assistants” over a month to see which texts people find.</p>
  </section>
}

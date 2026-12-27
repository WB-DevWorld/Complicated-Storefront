import type { Payload } from "payload"
import type { Source } from "@/settings/measure"
import { orNothing, reads } from "../totals"
import { Card, n, Table } from "./work"

/** How often each of a shop's own texts was opened, what brought people to it, and how often they went on to a product. */
export async function Reads({ payload, shop, days, country, names }: { payload: Payload; shop: number; days: number; country?: string; names: Record<Source, string> }) {
  const all = await orNothing(reads(payload, shop, days, country))
  if (!all?.length) return null
  // The caller has checked that the person may see this shop.
  const titles = new Map<string, { id: number; title: string }>()
  for (const collection of ["pages", "articles"] as const) for (const d of (await payload.find({ collection, where: { shop: { equals: shop } }, draft: true, depth: 0, pagination: false, overrideAccess: true, select: { name: true, title: true } })).docs) if (d.name) titles.set(`${collection}/${d.name}`, { id: d.id, title: d.title || d.name })
  return <Card title="Pages and articles">
    <Table columns={[{ name: "Text" }, { name: "Opened", num: true, label: true }, { name: "Visits that began there", num: true, label: true }, { name: "From there to a product", num: true, label: true }]} rows={all.map((r) => {
      const own = titles.get(r.name)
      return { key: r.name, cells: [own ? <a href={`/admin/collections/${r.name.split("/")[0]}/${own.id}`}>{own.title}</a> : r.name, n(r.reads),
        <>{n(r.landed.reduce((s, [, x]) => s + x, 0))}{r.landed.length > 0 && <small className="soft"> {r.landed.slice(0, 2).map(([s, x]) => `${names[s]}: ${n(x)}`).join(", ")}</small>}</>, n(r.led)] }
    })} />
    <p className="soft">A text keeps its numbers under the name it had then. Compare “Search engines” and “AI assistants” over a month to see which texts people find.</p>
  </Card>
}

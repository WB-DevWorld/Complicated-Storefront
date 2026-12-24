import Link from "next/link"
import { branch, categories, countOfEach, firstOfEach } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { designText } from "@/text/designs"
import { listOf } from "../designs/shared"
import { Pending } from "../pending"
import { type Branch, trail, tree } from "./tree"

type Where = ReturnType<typeof place>
export type Kind = { id: string; name: string; href: string; count: number; here?: boolean }

/** The categories below this one, or beside it when nothing is below, each with how many products it has. Those without any are left out. */
export async function kindsNear(w: Where, handle?: string): Promise<Kind[]> {
  const [all, m] = await Promise.all([categories(w.shop), market(w.shop, w.country)])
  if (!m) return []
  const top = tree(all), way = handle ? trail(top, handle) : [], here = way.at(-1)
  const list = !here ? top : here.children.length ? here.children : way.at(-2)?.children ?? top
  const counts = await countOfEach(w.shop, m.region, list.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) })))
  return list.flatMap((c) => { const count = counts.get(c.id) ?? 0; return count || c === here ? [{ id: c.id, name: c.name, href: `${w.path}/categories/${encodeURIComponent(c.handle)}`, count, here: c === here }] : [] })
}

/** The categories below, above a list: as words, or in some designs each with a picture and a count. */
export async function Subs({ w, below }: { w: Where; below: Branch[] }) {
  if (!below.length) return null
  if (!listOf(w.shop.brand.design).pictured) return <ul className="subs below">{below.map((c) => <li key={c.id}><Link href={`${w.path}/categories/${encodeURIComponent(c.handle)}`} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul>
  const [all, m] = await Promise.all([categories(w.shop), market(w.shop, w.country)])
  const groups = below.map((c) => ({ id: c.id, categoryIds: branch(all, c.id) }))
  const [examples, counts] = m ? await Promise.all([firstOfEach(w.shop, m.region, groups, true), countOfEach(w.shop, m.region, groups)]) : [new Map(), new Map()]
  return <ul className="subs seen">{below.map((c) => { const n = counts.get(c.id)
    return <li key={c.id}><Link href={`${w.path}/categories/${encodeURIComponent(c.handle)}`} prefetch={false}>
      <Picture picture={pictureFor(w.shop, w.lang, "category", c.handle, examples.get(c.id))} alt="" sizes="7rem" /><strong>{c.name}</strong>{n !== undefined && <span className="soft">{designText(w.lang).products(n)}</span>}<Pending />
    </Link></li> })}</ul>
}

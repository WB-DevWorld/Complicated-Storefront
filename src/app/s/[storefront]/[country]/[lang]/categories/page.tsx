import type { Metadata } from "next"
import Link from "next/link"
import { Pending } from "@/components"
import { narrowMetadata } from "@/components/catalogue/list-metadata"
import { readQuery } from "@/components/catalogue/query"
import { Trail } from "@/components/catalogue/trail"
import { tree } from "@/components/catalogue/tree"
import { categories } from "@/lib/catalogue"
import { type Params, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const w = await where(params)
  return narrowMetadata(w, "/categories", w.t.allCategories, readQuery({}))
}
export default async function AllCategories({ params }: { params: Params }) {
  const { shop, t, path } = await where(params)
  const top = tree(await categories(shop))
  return <>
    <Trail label={t.youAreHere} steps={[{ name: t.home, href: path }, { name: t.allCategories }]} />
    <h1>{t.allCategories}</h1>
    <p><Link className="button quiet" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></p>
    {top.length === 0 ? <div className="nothing"><p>{t.empty}</p></div> : <div className="grid kinds">{top.map((c) => <section className="panel" key={c.id}>
      <h2><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link></h2>
      {c.children.length > 0 && <ul>{c.children.map((x) => <li key={x.id}><Link href={`${path}/categories/${x.handle}`} prefetch={false}>{x.name}<Pending /></Link></li>)}</ul>}
    </section>)}</div>}
  </>
}

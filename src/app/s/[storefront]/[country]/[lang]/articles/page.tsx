import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { pageNumbers } from "@/components/catalogue/query"
import { partsOf } from "@/components/designs"
import { articlesOf } from "@/lib/articles"
import { one, type Params, type Search, where } from "@/lib/page"
import { articlesMeta } from "@/seo/metadata"
import { ArticlesData, Breadcrumbs } from "@/seo/structured"
import { contentText } from "@/text/content"

/** Everything the shop's staff wrote for readers, newest first. */
const PER_PAGE = 12, tail = "/articles"
type Props = { params: Params; searchParams: Search }
async function read({ params, searchParams }: Props) {
  const w = await where(params), asked = one((await searchParams).page) ?? "1", all = articlesOf(w.shop)
  const page = /^[1-9]\d{0,3}$/.test(asked) ? Number(asked) : 1, last = Math.max(1, Math.ceil(all.length / PER_PAGE))
  if (page > last) notFound()
  return { w, page, last, list: all.slice((page - 1) * PER_PAGE, page * PER_PAGE) }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, page } = await read(props)
  return articlesMeta(w, page)
}
export default async function Articles(props: Props) {
  const { w, page, last, list } = await read(props), t = contentText(w.lang), here = w.path + tail, { Stories } = partsOf(w.shop)
  const at = (n: number) => (n === 1 ? here : `${here}?page=${n}`)
  return <>
    <Breadcrumbs where={w} items={[{ name: t.articles, tail }]} />
    <h1>{t.articles}</h1>
    {list.length ? <><Stories w={w} list={list} first /><ArticlesData where={w} list={list} /></> : <div className="nothing"><p>{t.none}</p></div>}
    {last > 1 && <nav className="pages" aria-label={w.t.pages}>
      {page > 1 && <a rel="prev" href={at(page - 1)}>{w.t.prev}</a>}
      {pageNumbers(page, last).map((n, i) => n === null ? <span key={`gap${i}`} aria-hidden>…</span>
        : n === page ? <span key={n} aria-current="page"><span className="unseen">{w.t.page} </span>{n}</span>
        : <a key={n} href={at(n)}><span className="unseen">{w.t.page} </span>{n}</a>)}
      {page < last && <a rel="next" href={at(page + 1)}>{w.t.nextPage}</a>}
    </nav>}
  </>
}

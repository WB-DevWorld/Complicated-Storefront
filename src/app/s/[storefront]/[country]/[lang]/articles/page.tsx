import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ArticlePages, pageOfArticles, Topics } from "@/components/articles"
import { articlesOf, topicsOf } from "@/lib/articles"
import { one, type Params, type Search, where } from "@/lib/page"
import { articlesMeta } from "@/seo/metadata"
import { ArticlesData, Breadcrumbs } from "@/seo/structured"
import { contentText } from "@/text/content"
import { themePartsOf } from "@/themes/parts"

/** Everything the shop's staff wrote for readers, newest first. */
const tail = "/articles"
type Props = { params: Params; searchParams: Search }
async function read({ params, searchParams }: Props) {
  const w = await where(params), found = pageOfArticles(articlesOf(w.shop), one((await searchParams).page))
  if (!found) notFound()
  return { w, ...found }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, page } = await read(props)
  return articlesMeta(w, page)
}
export default async function Articles(props: Props) {
  const { w, page, last, list } = await read(props), t = contentText(w.lang), { Stories } = await themePartsOf(w.shop)
  return <>
    <Breadcrumbs where={w} items={[{ name: t.articles, tail }]} />
    <h1>{t.articles}</h1>
    <Topics w={w} list={topicsOf(w.shop)} />
    {list.length ? <><Stories w={w} list={list} first /><ArticlesData where={w} list={list} /></> : <div className="nothing"><p>{t.none}</p></div>}
    <ArticlePages w={w} here={w.path + tail} page={page} last={last} />
  </>
}

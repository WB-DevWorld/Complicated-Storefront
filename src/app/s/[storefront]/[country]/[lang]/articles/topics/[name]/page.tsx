import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ArticlePages, pageOfArticles, Topics } from "@/components/articles"
import { foreign, said } from "@/components/content"
import { articlesAbout, topicsOf, topicTail } from "@/lib/articles"
import { one, type Params, type Search, where } from "@/lib/page"
import { topicMeta } from "@/seo/metadata"
import { ArticlesData, Breadcrumbs } from "@/seo/structured"
import { contentText } from "@/text/content"
import { themePartsOf } from "@/themes/parts"

/** The articles about one topic, newest first. A topic without any article has no page. */
type Props = { params: Promise<Awaited<Params> & { name: string }>; searchParams: Search }
async function read({ params, searchParams }: Props) {
  const w = await where(params), { name } = await params, topics = topicsOf(w.shop), topic = topics.find((x) => x.name === name), title = topic && said(w.shop, topic.title, w.lang)
  const found = topic && pageOfArticles(articlesAbout(w.shop, topic), one((await searchParams).page))
  if (!topic || !title || !found) notFound()
  return { w, topics, topic, title, ...found }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, topic, title, page } = await read(props)
  return topicMeta(w, topic, title, page)
}
export default async function TopicPage(props: Props) {
  const { w, topics, topic, title, page, last, list } = await read(props), t = contentText(w.lang), tail = topicTail(topic), about = topic.description[title.lang], lang = foreign(w, title.lang), { Stories } = await themePartsOf(w.shop)
  return <>
    <Breadcrumbs where={w} items={[{ name: t.articles, tail: "/articles" }, { name: title.words, tail }]} />
    <h1 lang={lang}>{title.words}</h1>
    {about && page === 1 && <p className="topic-about" lang={lang}>{about}</p>}
    <Topics w={w} list={topics} now={topic.name} />
    <Stories w={w} list={list} first /><ArticlesData where={w} list={list} topic={{ tail, title: title.words }} />
    <ArticlePages w={w} here={w.path + tail} page={page} last={last} />
  </>
}

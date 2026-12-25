import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Byline, wordsOf } from "@/components/articles"
import { Blocks, OwnPicture } from "@/components/content"
import { partsOf } from "@/components/designs"
import { articlesOf, articleTail } from "@/lib/articles"
import { WithBeside } from "@/components/ways"
import { type Params, where } from "@/lib/page"
import { articleMeta } from "@/seo/metadata"
import { ArticleData, Breadcrumbs } from "@/seo/structured"
import { contentText } from "@/text/content"

const MORE = 3
type Props = { params: Promise<Awaited<Params> & { name: string }> }
async function read(params: Props["params"]) {
  const w = await where(params), { name } = await params, all = articlesOf(w.shop)
  const article = all.find((a) => a.name === name), words = article && wordsOf(w, article)
  if (!article || !words) notFound()
  return { w, article, words, more: all.filter((a) => a !== article).slice(0, MORE) }
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { w, article, words } = await read(params)
  return articleMeta(w, article, words)
}
export default async function ArticlePage({ params }: Props) {
  const { w, article, words, more } = await read(params), t = contentText(w.lang), { Stories } = partsOf(w.shop)
  return <>
    <Breadcrumbs where={w} items={[{ name: t.articles, tail: "/articles" }, { name: words.title, tail: articleTail(article) }]} />
    <ArticleData where={w} article={article} words={words} />
    <WithBeside w={w}><article className="reading">
      <h1 lang={words.foreign}>{words.title}</h1>
      <Byline w={w} article={article} />
      {article.picture && <OwnPicture w={w} picture={article.picture} sizes="(min-width: 760px) 44rem, 100vw" main />}
      <div className="written" lang={words.foreign}><Blocks w={w} blocks={words.body} /></div>
    </article></WithBeside>
    {more.length > 0 && <section className="section" aria-labelledby="more"><header><h2 id="more">{t.more}</h2></header><Stories w={w} list={more} level="h3" /></section>}
  </>
}

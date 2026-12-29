import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { Byline, ShareLinks, Topics, topicsIn, wordsOf } from "@/components/articles"
import { ChosenProducts } from "@/components/chosen-products"
import { LongText, OwnPicture } from "@/components/content"
import { WithBeside } from "@/components/ways"
import { articlesOf, articleTail, readNext, renamed } from "@/lib/articles"
import { byHandle } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Params, type Search, where } from "@/lib/page"
import { countRead } from "@/measure/tally"
import { articleMeta } from "@/seo/metadata"
import { ArticleData, Breadcrumbs } from "@/seo/structured"
import { contentText } from "@/text/content"
import { themePartsOf } from "@/themes/parts"

const MORE = 3
type Props = { params: Promise<Awaited<Params> & { name: string }>; searchParams: Search }
async function read(params: Props["params"]) {
  const w = await where(params), { name } = await params, all = articlesOf(w.shop)
  const article = all.find((a) => a.name === name), words = article && wordsOf(w, article)
  const moved = article ? undefined : renamed(all, name)
  if (moved) permanentRedirect(`${w.url}${articleTail({ name: moved })}`)
  if (!article || !words) notFound()
  return { w, article, words, more: readNext(w.shop, article, MORE) }
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { w, article, words } = await read(params)
  return articleMeta(w, article, words)
}
export default async function ArticlePage({ params, searchParams }: Props) {
  const { w, article, words, more } = await read(params), t = contentText(w.lang), topics = topicsIn(w, article), { Stories } = await themePartsOf(w.shop)
  const m = article.products.length ? await market(w.shop, w.country) : null, products = m ? await byHandle(w.shop, m.region, article.products) : []
  // Products that stand in the text itself aren't shown a second time under it.
  const told = new Set(words.body.flatMap((b) => (b.kind === "products" ? b.products : []))), others = article.products.filter((h) => !told.has(h))
  await countRead(w, articleTail(article), await searchParams)
  return <>
    <Breadcrumbs where={w} items={[{ name: t.articles, tail: "/articles" }, { name: words.title, tail: articleTail(article) }]} />
    <ArticleData where={w} article={article} words={words} topics={topics} products={products} />
    <WithBeside w={w}><article className="reading">
      <h1 lang={words.foreign}>{words.title}</h1>
      {words.summary && <p className="lede" lang={words.foreign}>{words.summary}</p>}
      <Byline w={w} article={article} minutes={words.minutes} />
      {article.picture && <OwnPicture w={w} picture={article.picture} sizes="(min-width: 760px) 44rem, 100vw" main />}
      <div className="written" lang={words.foreign}><LongText w={w} blocks={words.body} name={t.inside} /></div>
      <Topics w={w} list={topics} />
      <ShareLinks w={w} title={words.title} tail={articleTail(article)} />
    </article></WithBeside>
    {products.some((p) => others.includes(p.handle)) && <ChosenProducts w={w} handles={others} title={t.products} />}
    {more.length > 0 && <section className="section" aria-labelledby="more"><header><h2 id="more">{article.related.length || topics.length ? t.next : t.more}</h2></header><Stories w={w} list={more} level="h3" /></section>}
  </>
}

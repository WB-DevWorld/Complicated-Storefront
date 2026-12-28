import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { OrderHelp, Questions, Reach, WriteToUs } from "@/components/help"
import { NotHere } from "@/components/wanted"
import { helpDraft, helpOrder, helpSent, helpTo, questionsOf } from "@/lib/help"
import { market, product } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { productWords } from "@/seo/words"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  // Its answers stand in the shop's own pages, which are the ones to find.
  return { title: (await where(params)).t.helpTitle, robots: { index: false, follow: true } }
}
/** Everything a customer needs to get an answer, before and after buying. */
export default async function Help({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, country, lang, t, path } = w, s = await searchParams
  if (!shop.support) notFound()
  if (helpSent(shop, one(s.sent))) return <><div className="panel" role="status"><h1>{t.helpSent}</h1><p>{t.helpSentBody}</p><p><Link className="button" href={path} prefetch={false}>{t.helpBack}</Link></p></div><Reach w={w} /></>
  const find = (one(s.q) ?? "").trim().slice(0, 100), sealed = one(s.o), order = helpOrder(shop, sealed), handle = one(s.product), writes = helpTo(shop)
  return <>
    <h1>{t.helpTitle}</h1>
    <div className="two"><Reach w={w} /><OrderHelp w={w} /></div>
    <Questions w={w} list={questionsOf(shop, lang, find)} find={find} />
    <NotHere w={w} />
    {writes && <WriteToUs w={w} about={handle ? await named(handle) : undefined} order={order && sealed ? { number: order.number, sealed } : undefined} draft={await helpDraft(shop)} error={one(s.error)} />}
  </>
  /** The product's own name, or no product: an address somebody made up puts no words on the page. */
  async function named(handle: string) {
    try { const m = await market(shop, country), p = m && (await product(shop, m.region.id, handle)); return p ? { handle, title: productWords(p, country, lang).title } : undefined } catch { return undefined }
  }
}

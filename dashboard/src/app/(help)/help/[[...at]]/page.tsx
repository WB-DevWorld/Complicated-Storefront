import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { shown } from "../../../../help/pages"
import { Text } from "../../../../help/text"
import { helpOn } from "../../../../help/words"

export const dynamic = "force-dynamic"
type Props = { params: Promise<{ at?: string[] }> }
function find([who, id, ...more]: string[] = []) {
  if (!helpOn() || more.length) return null
  const all = shown(), group = all.find((g) => g.who === who), page = group?.list.find((h) => h.id === id)
  return (who && !group) || (id && !page) ? null : { all, group, page }
}
export async function generateMetadata({ params }: Props): Promise<Metadata> { const x = find((await params).at); return { title: x?.page ? `${x.page.title} | Help` : "Help" } }

/** All pages of help, those of one kind of reader, or one of them. */
export default async function Page({ params }: Props) {
  const x = find((await params).at)
  if (!x) notFound()
  const { all, group, page } = x
  if (!page) return <><h1>Help</h1>{(group ? [group] : all).map((g) => <section key={g.who} className="box"><h2>{g.name}</h2><ul className="help-list">{g.list.map((h) => <li key={h.id}><a href={`/help/${g.who}/${h.id}`}>{h.title}</a><span className="soft">{h.say}</span></li>)}</ul></section>)}</>
  const there = (to: string) => all.some((g) => g.list.some((h) => `${g.who}/${h.id}` === to))
  return <><article className="box help"><h1>{page.title}</h1><Text words={page.text} there={there} /></article>
    {page.open && <section className="box" data-tone="part"><h2>Not settled yet</h2>{page.open.map((o) => <p key={o.say}>{o.say}</p>)}</section>}
    <p><a href={`/help/${group!.who}`}>All pages of help</a></p></>
}

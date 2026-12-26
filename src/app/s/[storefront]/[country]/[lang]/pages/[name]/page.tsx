import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { LongText, pageOf } from "@/components/content"
import { partsOf } from "@/components/designs"
import { ContactList, nameOf } from "@/components/page-links"
import { PageParts } from "@/components/parts"
import { WithBeside } from "@/components/ways"
import { renamed } from "@/lib/articles"
import { type Params, type Search, where } from "@/lib/page"
import { pagesOf } from "@/lib/pages"
import { countRead } from "@/measure/tally"
import { outside } from "@/media/address"
import { writtenMeta } from "@/seo/metadata"
import { Breadcrumbs, PageData } from "@/seo/structured"
import { contentText } from "@/text/content"
import { themeOf } from "@/themes/registry"

/** A page the shop's staff wrote, such as delivery or returns. */
type Props = { params: Promise<Awaited<Params> & { name: string }>; searchParams: Search }
async function read(params: Props["params"]) {
  const w = await where(params), { name } = await params, page = pageOf(w, name), moved = page ? undefined : renamed(pagesOf(w.shop), name)
  if (moved) permanentRedirect(`${w.url}/pages/${moved}`)
  if (!page) notFound()
  return { w, name, page }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { w, name, page } = await read(params), first = page.parts.flatMap((p) => (p.kind === "banner" ? [p.picture] : p.kind === "banners" ? p.banners.map((b) => b.picture) : [])).find(Boolean)
  return writtenMeta(w, { tail: `/pages/${name}`, title: page.title, description: page.description ?? page.opening, languages: page.languages, hidden: page.hidden, searchTitle: page.searchTitle, share: page.share, image: outside(w.shop, first?.src) })
}
export default async function ShopPage({ params, searchParams }: Props) {
  const { w, name, page } = await read(params), landing = page.parts.length > 0, contact = name === nameOf(w, "contact"), { Written } = partsOf(w.shop)
  await countRead(w, `/pages/${name}`, await searchParams)
  const theme = await themeOf(w.shop)
  // A theme that draws these pages itself. What staff put under the text stays the usual parts.
  if (theme?.Written) return <>
    <Breadcrumbs where={w} items={[{ name: page.title, tail: `/pages/${name}` }]} />
    <theme.Written facts={{ w, name, page }} settings={theme.values} />
    {landing && <><PageData where={w} tail={`/pages/${name}`} title={page.title} lang={page.foreign ?? w.lang} /><PageParts w={w} parts={page.parts} first={!page.body.some((b) => b.kind === "picture")} /></>}
  </>
  return <>
    <Breadcrumbs where={w} items={[{ name: page.title, tail: `/pages/${name}` }]} />
    <WithBeside w={w}>{Written ? <Written w={w} page={page} contact={contact} /> : <article className="written" lang={page.foreign}><h1>{page.title}</h1><LongText w={w} blocks={page.body} name={contentText(w.lang).inPage} />{contact && <ContactList w={w} />}</article>}</WithBeside>
    {landing && <><PageData where={w} tail={`/pages/${name}`} title={page.title} lang={page.foreign ?? w.lang} /><PageParts w={w} parts={page.parts} first={!page.body.some((b) => b.kind === "picture")} /></>}
  </>
}

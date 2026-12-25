import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Blocks, pageOf } from "@/components/content"
import { ContactList, nameOf } from "@/components/page-links"
import { type Params, where } from "@/lib/page"
import { writtenMeta } from "@/seo/metadata"
import { Breadcrumbs } from "@/seo/structured"
import { themeOf } from "@/themes/registry"

/** A page the shop's staff wrote, such as delivery or returns. */
type Props = { params: Promise<Awaited<Params> & { name: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = await where(params), { name } = await params, page = pageOf(w, name)
  if (!page) notFound()
  return writtenMeta(w, { tail: `/pages/${name}`, title: page.title, description: page.description ?? page.opening, languages: page.languages, hidden: page.hidden })
}
export default async function ShopPage({ params }: Props) {
  const w = await where(params), { name } = await params, page = pageOf(w, name)
  if (!page) notFound()
  const theme = await themeOf(w.shop)
  return <>
    <Breadcrumbs where={w} items={[{ name: page.title, tail: `/pages/${name}` }]} />
    {theme?.Written ? <theme.Written facts={{ w, name, page }} settings={theme.values} />
      : <article className="written" lang={page.foreign}><h1>{page.title}</h1><Blocks w={w} blocks={page.body} />{name === nameOf(w, "contact") && <ContactList w={w} />}</article>}
  </>
}

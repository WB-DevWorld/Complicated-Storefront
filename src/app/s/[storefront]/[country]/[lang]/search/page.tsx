import type { Metadata } from "next"
import Link from "next/link"
import { FoundTexts } from "@/components/articles"
import { ListPage } from "@/components/catalogue/list-page"
import { Listing } from "@/components/catalogue/listing"
import { NewRow } from "@/components/catalogue/new-row"
import { isNarrowed, readQuery } from "@/components/catalogue/query"
import { tree } from "@/components/catalogue/tree"
import { partsOf } from "@/components/designs"
import { nameOf, PageLinks } from "@/components/page-links"
import { NotHere } from "@/components/wanted"
import { searchesAll } from "@/lib/all-stores"
import { categories } from "@/lib/catalogue"
import { neighbours } from "@/lib/neighbours"
import { type Params, type Search, where } from "@/lib/page"
import { countSearch } from "@/measure/tally"
import { searchMeta } from "@/seo/metadata"

type Props = { params: Params; searchParams: Search }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const w = await where(params)
  const { q } = readQuery(await searchParams)
  return searchMeta(w, q ? `${w.t.searchFor} ${q}` : w.t.search)
}
export default async function SearchPage({ params, searchParams }: Props) {
  const w = await where(params)
  const { shop, t, path } = w
  const query = readQuery(await searchParams), { Shelf } = partsOf(shop)
  if (!query.q) return <><h1>{t.search}</h1>{Shelf ? <Shelf w={w} /> : <Kinds />}<NewRow w={w} /></>
  const heading = `${t.searchFor} “${query.q}”`
  return <ListPage w={w} name={heading} below={Shelf && <Shelf w={w} />}>
    <Listing w={w} tail="/search" title={t.searchFor} heading={heading} query={query} counted={query.page === 1 && !isNarrowed(query) ? (n) => countSearch(w, `${path}/search`, query.q!, n) : undefined} nothing={(meant) => <><div className="nothing">
      <h2>{t.noneFor} “{query.q}”</h2>
      {meant.length > 0 && <p className="row meant"><span>{t.didYouMean}</span>{meant.map((q) => <Link key={q} className="button" rel="nofollow" href={`${path}/search?${new URLSearchParams({ q })}`} prefetch={false}>{q}</Link>)}</p>}
      <p>{t.tryThis}</p><Kinds /><NotHere w={w} what={query.q} /><Ask q={query.q!} />
    </div><NewRow w={w} /></>} />
    {searchesAll(shop) && neighbours(w).length > 0 && <p><Link className="button quiet" rel="nofollow" prefetch={false} href={`${path}/shops/search?${new URLSearchParams({ q: query.q })}`}>{t.allAlso}</Link></p>}
    {query.page === 1 && <FoundTexts w={w} q={query.q} />}
  </ListPage>

  async function Kinds() {
    const top = tree(await categories(shop))
    return <p className="row">{top.slice(0, 8).map((c) => <Link key={c.id} className="button quiet" href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}</Link>)}
      <Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p>
  }
  /** The ways to ask that the shop's record has. */
  function Ask({ q }: { q: string }) {
    const { whatsapp } = shop.brand, chat = whatsapp && `https://wa.me/${whatsapp}?${new URLSearchParams({ text: `${t.askAbout} ${q}` })}`, contact = nameOf(w, "contact")
    return (chat || contact) && <><p>{t.stillNot}</p>
      {chat && <p><a className="button quiet" href={chat} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
      <PageLinks w={w} of={["contact"]} /></>
  }
}

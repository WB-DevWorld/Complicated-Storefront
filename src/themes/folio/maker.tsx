import Link from "next/link"
import type { ProductFacts } from "@/commerce/product"
import { Pending } from "@/components"
import { Products } from "@/components/catalogue/product-card"
import { writeQuery } from "@/components/catalogue/query"
import { brands, listing } from "@/lib/catalogue"
import { ratesFor } from "@/lib/rates"
import { listWords } from "@/seo/lists"
import { folioText } from "./text"

const MOST = 12
type Props = Pick<ProductFacts, "w" | "region"> & { /** Who wrote it, and under which specification that stands. */ author?: { field: string; names: string[] }; /** The brand's page. */ brand?: string; /** The product on whose page this stands. */ product: string }

export const authorLink = (path: string, field: string, name: string) => `${path}/products${writeQuery({ page: 1, brands: [], inStock: false, sale: false, specs: { [field]: [name] } })}`

/** A text with several names in it is shown, but it is nobody's, so it leads nowhere. */
export const onePerson = (name: string) => !/[,;&/+]|\s(and|et|with|avec)\s/i.test(name)

/** What else the shop has by the same author, or from the same brand: first what is of another kind. Then what staff say about the brand. */
export async function Maker({ w, region, author, brand: handle, product }: Props) {
  const { shop, path, t } = w, words = folioText(w.lang)
  // Never a reason to lose the page.
  const find = (o: Parameters<typeof listing>[2]) => listing(shop, region, o).then((x) => x.products, () => [])
  const base = { sort: "newest", limit: MOST, offset: 0 } as const
  const others = <T extends { id: string }>(all: T[]) => all.filter((p) => p.id !== product)
  const brand = handle ? (await brands(shop, region).catch(() => null))?.brands.find((b) => b.handle === handle) : undefined
  // The heading names one author, so the list is theirs alone.
  const first = author?.names.find(onePerson)
  let all = author && first ? await find({ ...base, filters: { inStock: true, specifications: { [author.field]: [first] } } }) : [], written = others(all).length > 0
  if (!written) all = brand ? await find({ ...base, brands: brand.names, filters: { inStock: true } }) : []
  const intro = brand && listWords(shop, "brand", brand.handle, w.lang).intro
  const kinds = new Set(all.find((p) => p.id === product)?.categories?.map((c) => c.id)), same = (p: (typeof all)[number]) => Number(p.categories?.some((c) => kinds.has(c.id)) ?? false)
  const list = others(all).sort((a, b) => same(a) - same(b)), name = written ? first! : brand?.name
  if (!name || (!list.length && !intro)) return null
  const href = written ? authorLink(path, author!.field, name) : `${path}/brands/${handle}`
  return <section className="by" aria-label={list.length ? undefined : words.about(brand!.name)} aria-labelledby={list.length ? "by" : undefined}>
    {list.length > 0 && <>
      <header><h2 id="by">{written ? words.moreBy(name) : words.moreFrom(name)}</h2><Link href={href} rel={written ? "nofollow" : undefined} prefetch={false}>{t.seeAll}<span className="unseen">: {name}</span><Pending /></Link></header>
      <Products list={list} rail w={w} currency={region.currency_code} rates={await ratesFor(shop)} />
    </>}
    {intro && <div className="intro"><h2>{words.about(brand!.name)}</h2><p>{intro}</p></div>}
  </section>
}

import Link from "next/link"
import type { ProductFacts } from "@/commerce/product"
import { Pending } from "@/components"
import { brands, categories, listing } from "@/lib/catalogue"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { listWords } from "@/seo/lists"
import { productWords } from "@/seo/words"
import { designText } from "@/text/designs"
import { studioText } from "./text"

const FEW = 2, KINDS = 4, OTHERS = 3
type Seen = ReturnType<typeof pictureFor>
/** The staff's own picture fills the place. A product's stands in it, on a colour. */
const Stage = ({ own, picture, sizes }: { own?: Seen; picture: Seen; sizes: string }) => <span className={own ? "stage full" : "stage"}><Picture picture={own ?? picture} alt="" sizes={sizes} /></span>

/** Who makes the product: a picture of something else they make, what the shop says of them, what kinds of things it has from them, and a few of those. */
export async function Maker({ facts: { w, region, brand: made, id } }: { facts: ProductFacts }) {
  const { shop, country, lang, path } = w, handle = made?.handle, words = studioText(lang)
  if (!handle) return null
  const [known, all] = await Promise.all([brands(shop, region).catch(() => null), categories(shop).catch(() => [])])
  const brand = known?.brands.find((b) => b.handle === handle)
  if (!known || !brand || brand.count < FEW) return null
  // Never a reason to lose the page.
  const found = await listing(shop, region, { brands: brand.names, filters: { inStock: true }, sort: "newest", limit: 24, offset: 0 }).catch(() => null)
  const others = (found?.products ?? []).filter((p) => p.id !== id && picturesOf(p, null, shop).length)
  if (!others.length) return null
  const kinds = all.filter((c) => known.inCategory.get(c.id)?.some((b) => b.handle === handle)).flatMap((c) => {
    const p = others.find((x) => x.categories?.some((y) => y.id === c.id))
    return p ? [{ c, p }] : []
  }).slice(0, KINDS)
  const also = others.slice(0, OTHERS), own = pictureFor(shop, lang, "brand", handle), intro = listWords(shop, "brand", handle, lang).intro
  return <section className="about-maker" aria-labelledby="maker">
    <h2 id="maker">{words.about}</h2>
    <Stage own={own} picture={picturesOf(others[0]!, null, shop)[0]} sizes="(min-width: 700px) 40rem, 100vw" />
    <div>
      <header><h3>{brand.name}</h3><Link className="button" href={`${path}/brands/${handle}`} prefetch={false}>{w.t.seeAll}<span className="unseen">: {brand.name}</span><Pending /></Link></header>
      <p className="soft">{designText(lang).products(brand.count)}</p>
      {intro && <p>{intro}</p>}
      {kinds.length > 0 && <ul className="kinds-of">{kinds.map(({ c, p }) => <li key={c.id}><Link href={`${path}/categories/${encodeURIComponent(c.handle)}/${handle}`} prefetch={false}><Stage own={pictureFor(shop, lang, "category", c.handle)} picture={picturesOf(p, null, shop)[0]} sizes="6rem" />{c.name}<Pending /></Link></li>)}</ul>}
      <h4>{words.also(brand.name)}</h4><ul className="also">{also.map((p) => <li key={p.id}><Link href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}><Picture picture={picturesOf(p, null, shop)[0]} alt="" sizes="4rem" />{productWords(p, country, lang).title}<Pending /></Link></li>)}</ul>
    </div>
  </section>
}

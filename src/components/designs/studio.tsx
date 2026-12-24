import Link from "next/link"
import { brands, categories, listing } from "@/lib/catalogue"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { listWords } from "@/seo/lists"
import { designText } from "@/text/designs"
import { Icon } from "../icons"
import { Pending } from "../pending"
import type { CategoryTopProps, MakerProps } from "./home"

/** The parts of the studio design on a category's and a product's page. Its home page is in studio-home.tsx, its frame in studio-frame.tsx. */
const FEW = 2, KINDS = 4

/** A category's name on a band across the page, with one of its products and the way back up. */
export function StudioCategoryTop({ w, handle, title, example, up }: CategoryTopProps) {
  const picture = pictureFor(w.shop, w.lang, "category", handle, example)
  return <div className="band"><div className="wrap">
    {up && <Link className="up" href={w.path + up.tail} prefetch={false} aria-label={up.name}><Icon name="next" /><Pending /></Link>}<h1>{title}</h1>
    {picture && <span className="blob"><Picture picture={picture} alt="" sizes="(min-width: 900px) 20rem, 6rem" /></span>}
  </div></div>
}

type Seen = ReturnType<typeof pictureFor>
/** The staff's own picture fills the place. A product's stands in it, on a colour. */
export const Stage = ({ own, picture, sizes }: { own: Seen; picture: Seen; sizes: string }) => <span className={own ? "stage full" : "stage"}><Picture picture={own ?? picture} alt="" sizes={sizes} /></span>
/** Who makes the product, under its description: a picture of something else they make, what the shop says of them, and what kinds of things the shop has from them. */
export async function StudioMaker({ w, region, handle, product }: MakerProps) {
  const { shop, path } = w, [made, all] = await Promise.all([brands(shop, region).catch(() => null), categories(shop).catch(() => [])])
  const brand = made?.brands.find((b) => b.handle === handle)
  if (!made || !brand || brand.count < FEW) return null
  // Never a reason to lose the page.
  const found = await listing(shop, region, { brands: brand.names, filters: { inStock: true }, sort: "newest", limit: 24, offset: 0 }).catch(() => null)
  const others = (found?.products ?? []).filter((p) => p.id !== product && picturesOf(p, null, shop).length)
  if (!others.length) return null
  const kinds = all.filter((c) => made.inCategory.get(c.id)?.some((b) => b.handle === handle)).flatMap((c) => {
    const p = others.find((x) => x.categories?.some((y) => y.id === c.id))
    return p ? [{ c, p }] : []
  }).slice(0, KINDS)
  const intro = listWords(shop, "brand", handle, w.lang).intro, to = `${path}/brands/${handle}`
  return <section className="about-maker" aria-labelledby="maker">
    <Stage own={pictureFor(shop, w.lang, "brand", handle)} picture={picturesOf(others[0]!, null, shop)[0]} sizes="(min-width: 700px) 40rem, 100vw" />
    <div>
      <header><h2 id="maker">{brand.name}</h2><Link className="button" href={to} prefetch={false}>{w.t.seeAll}<span className="unseen">: {brand.name}</span><Pending /></Link></header>
      <p className="soft">{designText(w.lang).products(brand.count)}</p>
      {intro && <p>{intro}</p>}
      {kinds.length > 0 && <ul>{kinds.map(({ c, p }) => <li key={c.id}><Link href={`${path}/categories/${encodeURIComponent(c.handle)}/${handle}`} prefetch={false}><Stage own={pictureFor(shop, w.lang, "category", c.handle)} picture={picturesOf(p, null, shop)[0]} sizes="6rem" />{c.name}<Pending /></Link></li>)}</ul>}
    </div>
  </section>
}

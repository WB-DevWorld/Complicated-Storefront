import Link from "next/link"
import { countryName } from "@/lib/countries"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { Banner, Banners } from "../content"
import { Pending } from "../pending"
import type { CategoriesProps, LeadProps } from "./home"

const COVERS = 3, WORDS = 7

/**
 * The staff's own banner. Several side by side stand next to the categories on a wide screen. Without
 * one, a panel in the shop's colours with its newest covers, spread like a hand of cards.
 */
export function FolioLead({ w, top, banner, newest }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const title = <h1>{shop.name} {countryName(country, lang)}</h1>, tagline = shop.brand.tagline[lang]
  if (banner) return <>
    <div className="welcome">{title}{tagline && <p>{tagline}</p>}</div>
    {banner.kind === "banner" ? <Banner w={w} banner={banner} first /> : <div className="front">
      {top.length > 0 && <nav aria-label={t.categories}><ul>{top.slice(0, WORDS).map((c) => <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{c.name}<Pending /></Link></li>)}</ul></nav>}
      <Banners w={w} part={banner} first />
    </div>}
  </>
  const covers = newest.flatMap((p) => { const picture = picturesOf(p, null, shop)[0]; return picture ? [{ p, picture }] : [] }).slice(0, COVERS)
  return <section className="opening">
    <div>{title}{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>
    <ul>{covers.map(({ p, picture }, i) => <li key={p.id}><Link href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
      <Picture picture={picture} alt={productWords(p, country, lang).title} sizes="(min-width: 900px) 15rem, 40vw" priority={i === 0} />
    </Link></li>)}</ul>
  </section>
}

/** Every category with the cover of one of its products. */
export function FolioCategories({ w, top, examples }: CategoriesProps) {
  const { shop, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="kinds">{top.map((c) => {
      const p = examples.get(c.id), picture = p && picturesOf(p, null, shop)[0]
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <span>{c.name}</span>{picture && <Picture picture={picture} alt="" sizes="6rem" />}<Pending />
      </Link></li>
    })}</ul>
  </section>
}

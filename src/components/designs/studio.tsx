import Link from "next/link"
import { countryName } from "@/lib/countries"
import { money } from "@/lib/money"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { Banner, Banners } from "../content"
import { Pending } from "../pending"
import type { CategoriesProps, LeadProps } from "./home"

/** The staff's own banner, or else the shop's name beside its newest product that has a picture. */
export function StudioLead({ w, banner, newest, selling }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const title = <h1>{shop.name} {countryName(country, lang)}</h1>, tagline = shop.brand.tagline[lang]
  if (banner) return <>{banner.kind === "banner" ? <Banner w={w} banner={banner} first /> : <Banners w={w} part={banner} first />}<div className="welcome">{title}{tagline && <p>{tagline}</p>}</div></>
  const p = newest.find((x) => picturesOf(x, null, shop).length)
  const amounts = p?.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? []) ?? []
  return <section className="lead">
    <div>{title}{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>
    {p && <Link className="star" href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
      <span className="blob"><Picture picture={picturesOf(p, null, shop)[0]} alt="" sizes="(min-width: 900px) 30rem, 70vw" priority /></span>
      <span className="tag"><span className="soft">{t.newest}</span><strong>{productWords(p, country, lang).title}</strong>
        {selling && amounts.length > 0 && <span>{amounts.some((a) => a !== amounts[0]) && `${t.from} `}<span className="price">{money(Math.min(...amounts), selling.currency, lang)}</span></span>}</span>
      <Pending />
    </Link>}
  </section>
}

export function StudioCategories({ w, top, examples }: CategoriesProps) {
  const { shop, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="rounds">{top.map((c) => {
      const p = examples.get(c.id)
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>
        <Picture picture={p && picturesOf(p, null, shop)[0]} alt="" sizes="(min-width: 900px) 14rem, 45vw" /><span>{c.name}</span><Pending />
      </Link></li>
    })}</ul>
  </section>
}

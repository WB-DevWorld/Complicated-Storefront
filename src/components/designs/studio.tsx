import Link from "next/link"
import { countryName } from "@/lib/countries"
import { money } from "@/lib/money"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { Banner, Banners } from "../content"
import { Pending } from "../pending"
import type { CategoriesProps, LeadProps, TitleProps } from "./home"

/** The staff's own first banner across the page with the others below it, or else the shop's name. Words without a picture get the shop's newest product beside them. */
export function StudioLead({ w, banner, newest, selling }: LeadProps) {
  const { shop, country, lang, t, path } = w
  const title = <h1>{shop.name} {countryName(country, lang)}</h1>, tagline = shop.brand.tagline[lang]
  const [large, ...others] = !banner ? [] : banner.kind === "banner" ? [banner] : banner.banners
  const star = <Star w={w} newest={newest} selling={selling} />
  if (!large) return <section className="lead"><div>{title}{tagline && <p>{tagline}</p>}<Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></div>{star}</section>
  const first = <Banner w={w} banner={large} first sizes="(min-width: 1460px) 790px, (min-width: 900px) 55vw, 100vw" />
  return <>
    {large.picture ? first : <div className="lead">{first}{star}</div>}
    {others.length > 0 && <Banners w={w} part={{ kind: "banners", banners: others }} />}
    <div className="welcome after">{title}{tagline && <p>{tagline}</p>}</div>
  </>
}
/** The newest product that has a picture, with its name and price. */
function Star({ w: { shop, country, lang, t, path }, newest, selling }: Pick<LeadProps, "w" | "newest" | "selling">) {
  const p = newest.find((x) => picturesOf(x, null, shop).length)
  if (!p) return null
  const amounts = p.variants.flatMap((v) => v.calculated_price?.calculated_amount ?? [])
  return <Link className="star" href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
    <span className="blob"><Picture picture={picturesOf(p, null, shop)[0]} alt="" sizes="(min-width: 900px) 30rem, 70vw" priority /></span>
    <span className="tag"><span className="soft">{t.newest}</span><strong>{productWords(p, country, lang).title}</strong>
      {selling && amounts.length > 0 && <span>{amounts.some((a) => a !== amounts[0]) && `${t.from} `}<span className="price">{money(Math.min(...amounts), selling.currency, lang)}</span></span>}</span>
    <Pending />
  </Link>
}

/** A category's name on a coloured band, with one of its products. */
export function StudioTitle({ w, title, example }: TitleProps) {
  const picture = example && picturesOf(example, null, w.shop)[0]
  return <div className="band"><h1>{title}</h1>{picture && <Picture picture={picture} alt="" sizes="(min-width: 900px) 18rem, 35vw" />}</div>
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

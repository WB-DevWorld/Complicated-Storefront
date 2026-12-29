import Link from "next/link"
import { articleTail } from "@/lib/articles"
import { countryName } from "@/lib/countries"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { pictureFor, picturesOf } from "@/media/pictures"
import { contentText } from "@/text/content"
import { clayText } from "@/themes/clay/text"
import { Pending } from ".."
import { type ArticleCards, Day, wordsOf } from "../articles"
import { Subs } from "../catalogue/near"
import { menuCategories, trail, tree } from "../catalogue/tree"
import { Banner, OwnPicture, said } from "../content"
import type { CategoriesProps, CategoryTopProps, LeadProps } from "./home"
import { Slides } from "./slides"

type Where = ReturnType<typeof place>

/**
 * What staff put first fills the width of the page, several banners as slides. The name above it is then for screen readers and search engines (clay.css).
 * With no banner, the name stands beside the newest product that has a picture. A banner without a picture borrows one the same way.
 */
export function ClayLead({ w, banner, newest }: LeadProps) {
  const { shop, country, lang } = w, tagline = shop.brand.tagline[lang]
  const told = (banner?.kind === "banners" ? banner.banners : banner ? [banner] : []).flatMap((b) => { const title = said(shop, b.title, lang); return title ? [{ b, name: title.words }] : [] })
  const seen = newest.flatMap((p) => picturesOf(p, null, shop)[0] ?? []), star = told.length ? undefined : seen[0]
  const drawn = (i: number) => seen.length > 0 && <Picture picture={seen[i % seen.length]} alt="" sizes="(min-width: 700px) 45vw, 90vw" priority={i === 0} />
  return <>
    <div className="welcome">
      <div><h1>{shop.name} {countryName(country, lang)}</h1>{tagline && <p>{tagline}</p>}</div>
      {star && <Picture picture={star} alt="" sizes="(min-width: 900px) 30rem, 90vw" priority />}
    </div>
    {told.length > 0 && <div className="opening">{told.length > 1
      ? <Slides label={shop.name} names={told.map((x) => x.name)}>{told.map(({ b }, i) => <Banner key={i} w={w} banner={b} first={i === 0} sizes="100vw" still={drawn(i)} />)}</Slides>
      : <Banner w={w} banner={told[0]!.b} first sizes="100vw" still={drawn(0)} />}</div>}
  </>
}

/** One ruled row, each name beside one of its products. */
export function ClayCategories({ w, top, examples }: CategoriesProps) {
  const { shop, lang, t, path } = w
  return <section aria-labelledby="kinds" className="section">
    <header><h2 id="kinds">{t.categories}</h2><Link href={`${path}/categories`} prefetch={false}>{t.seeAll}</Link></header>
    <ul className="tiles">{top.map((c) => {
      const picture = pictureFor(shop, lang, "category", c.handle, examples.get(c.id))
      return <li key={c.id}><Link href={`${path}/categories/${c.handle}`} prefetch={false}>{picture && <Picture picture={picture} alt="" sizes="4rem" />}{c.name}<Pending /></Link></li>
    })}</ul>
  </section>
}

/** Articles as ruled rows: the picture, who wrote it and what it is about, and a button. */
export function ClayStories({ w, list, first, level: Title = "h2" }: Parameters<typeof ArticleCards>[0]) {
  return <ul className="stories">{list.map((a, i) => {
    const words = wordsOf(w, a), here = words?.foreign && w.lang
    return words && <li key={a.name}><article className="story" lang={words.foreign}>
      {a.picture && <OwnPicture w={w} picture={a.picture} sizes="(min-width: 900px) 320px, (min-width: 640px) 40vw, 100vw" main={first && i === 0} beside />}
      <div><Title><Link href={w.path + articleTail(a)} prefetch={false}>{words.title}<Pending /></Link></Title>
        <p className="when" lang={here}><Day date={a.date} lang={w.lang} /></p>
        {a.author && <p className="writer" lang={here}>{contentText(w.lang).by} {a.author}</p>}
        {words.description && <p className="about">{words.description}</p>}</div>
      {/* The name above is the link, and covers all of it. */}
      <span className="button" lang={here} aria-hidden>{clayText(w.lang).read}</span>
    </article></li>
  })}</ul>
}

/** The main categories above a list, in the same ruled row as on the home page. */
export async function ClayShelf({ w }: { w: Where }) {
  return <Subs w={w} below={tree(await menuCategories(w.shop))} />
}
/** The name of the category, and those beside it when none are below it: the page shows the ones below. */
export async function ClayCategoryTop({ w, handle, title }: CategoryTopProps) {
  const top = tree(await menuCategories(w.shop)), way = trail(top, handle)
  const beside = way.at(-1)?.children.length ? [] : way.at(-2)?.children ?? top
  return <><h1>{title}</h1>{beside.length > 1 && <Subs w={w} below={beside} />}</>
}

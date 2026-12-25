import Link from "next/link"
import { countryName, languagesFor } from "@/lib/countries"
import { sellsIn } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { fill } from "@/text/seo"
import { Pending } from "./pending"

/**
 * For a country that has no prices in Medusa, so nothing can be sold there: where this shop does sell, and the way
 * there. The countries are those of the shop's checkout that have prices, so this goes by itself once a country gets some.
 */
export async function Away({ w, tail = "", heading }: { w: ReturnType<typeof place>; /** The same page there, such as a product's. */ tail?: string; /** The page has no other name. */ heading?: boolean }) {
  const { shop, lang, t } = w, open = await sellsIn(shop), Words = heading ? "h1" : "p"
  const names = new Intl.ListFormat(lang).format(open.map((c) => countryName(c, lang)))
  return <div className="nothing">
    <Words>{open.length ? fill(t.sellsOnlyIn, { countries: names }) : t.empty}</Words>
    {open.length > 0 && <div className="row">{open.map((c) => {
      const spoken = languagesFor(shop, c), there = spoken.includes(lang) ? lang : spoken[0]!
      return <Link key={c} className="button" href={`${shop.publicPath}/${c}/${there}${tail}`} hrefLang={there} prefetch={false}>{fill(t.shopFor, { country: countryName(c, lang) })}<Pending /></Link>
    })}</div>}
  </div>
}

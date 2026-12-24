import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { Icon } from "@/components"
import { ListFilter } from "@/components/list-filter"
import { storefront } from "@/lib/config"
import { countryName, countryOpen, languagesFor, openCountries } from "@/lib/countries"
import { text } from "@/lib/text"
import { chooseMetadata } from "@/seo/metadata"

type Props = { params: Promise<{ storefront: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = storefront((await params).storefront)
  if (!shop) return {}
  return chooseMetadata(shop, `${shop.name}: ${text(shop.defaultLanguage).choose}`)
}

export default async function Choose({ params }: Props) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const lang = shop.defaultLanguage
  const t = text(lang)
  // A suggestion only. Nobody is sent to a country they did not choose.
  const guess = ((await headers()).get("cf-ipcountry") ?? "").toLowerCase()
  const href = (c: string) => `${shop.publicPath}/${c}/${languagesFor(shop, c)[0]}`
  const suggested = [...new Set([...(countryOpen(shop, guess) ? [guess] : []), ...shop.checkoutCountries, ...shop.seo.indexedCountries])].slice(0, 6)
  // Only versions that search engines may list are worth their time.
  const rel = (c: string) => (shop.seo.indexedCountries.includes(c) ? undefined : "nofollow")
  return <>
    <h1>{t.choose}</h1>
    <p>{t.chooseWhy}</p>
    {suggested.length > 0 && <ul className="tiles">{suggested.map((c) => <li key={c}><a href={href(c)} rel={rel(c)}><span><span className="soft">{t.shopIn}</span><br />{countryName(c, lang)}</span><Icon name="next" /></a></li>)}</ul>}
    <ListFilter list="countries" label={t.findCountry} />
    <ul className="countries" id="countries">{openCountries(shop, lang).map((c) => <li key={c.code}><a href={href(c.code)} rel={rel(c.code)}>{c.name}</a></li>)}</ul>
  </>
}

import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { countryName, countryOpen, languagesFor, openCountries } from "@/lib/countries"
import { text } from "@/lib/text"
import { chooseMeta } from "@/seo/metadata"

type Props = { params: Promise<{ storefront: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = storefront((await params).storefront)
  if (!shop) return {}
  return chooseMeta(shop, `${shop.name}: ${text(shop.defaultLanguage).choose}`)
}

export default async function Choose({ params }: Props) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const lang = shop.defaultLanguage
  const t = text(lang)
  // A suggestion only. Nobody is sent to a country they did not choose.
  const guess = ((await headers()).get("cf-ipcountry") ?? "").toLowerCase()
  const href = (c: string) => `${shop.publicPath}/${c}/${languagesFor(shop, c)[0]}`
  return <>
    <h1>{t.choose}</h1>
    <p>{t.chooseWhy}</p>
    {countryOpen(shop, guess) && <p><a className="button" rel="nofollow" href={href(guess)}>{t.continueTo} {countryName(guess, lang)}</a></p>}
    <ul className="countries">{openCountries(shop, lang).map((c) => <li key={c.code}><a href={href(c.code)} rel={shop.seo.indexedCountries.includes(c.code) ? undefined : "nofollow"}>{c.name}</a></li>)}</ul>
  </>
}

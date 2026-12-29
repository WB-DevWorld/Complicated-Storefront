import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { Icon } from "@/components"
import { ListFilter } from "@/components/list-filter"
import { type Storefront, storefront } from "@/lib/config"
import { countryName, isCountry, languagesFor, openCountries } from "@/lib/countries"
import { sellsIn } from "@/lib/medusa"
import { text } from "@/lib/text"
import { chooseMeta } from "@/seo/metadata"
import { fill } from "@/text/seo"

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
  const sells = await openForOrders(shop)
  // A suggestion only. Only a shop with one country to buy in opens there by itself (src/proxy.ts).
  const guess = ((await headers()).get("cf-ipcountry") ?? "").toLowerCase()
  const href = (c: string) => `${shop.publicPath}/${c}/${languagesFor(shop, c)[0]}`
  // Not known, or nowhere yet: what the shop's own record says. The visitor's country comes first, but only as one of these.
  const offered = sells.length ? sells : [...new Set([...shop.checkoutCountries, ...shop.seo.indexedCountries])]
  const first = [...offered.filter((c) => c === guess), ...offered.filter((c) => c !== guess)].slice(0, TILES)
  // Only versions that search engines may list are worth their time.
  const rel = (c: string) => (shop.seo.indexedCountries.includes(c) ? undefined : "nofollow")
  // Every country has its own version, so all of them stay within reach.
  const every = <>
    <ListFilter list="countries" label={t.findCountry} />
    <ul className="countries" id="countries">{openCountries(shop, lang).map((c) => <li key={c.code}><a href={href(c.code)} rel={rel(c.code)}>{c.name}</a></li>)}</ul>
  </>
  return <>
    <h1>{t.choose}</h1>
    <p>{t.chooseWhy}</p>
    {sells.length > 0 && isCountry(guess) && !sells.includes(guess) && <p>{fill(t.notHere, { country: countryName(guess, lang) })}</p>}
    {first.length > 0 && <ul className="tiles">{first.map((c) => <li key={c}><a href={href(c)} rel={rel(c)}><span><span className="soft">{t.shopIn}</span><br />{countryName(c, lang)}</span><Icon name="next" /></a></li>)}</ul>}
    {sells.length > 0 ? <details className="elsewhere" open={sells.length > TILES}><summary>{t.otherCountries}</summary>{every}</details> : every}
  </>
}

/** With more countries than this, the box to find one stands open below them. */
const TILES = 6
/** Where people can order, by Medusa. Nothing when it doesn't answer soon: this page must not wait for it. */
const PATIENCE = 2500
const openForOrders = (shop: Storefront) => Promise.race([sellsIn(shop), new Promise<string[]>((done) => setTimeout(done, PATIENCE, []))]).catch((): string[] => [])

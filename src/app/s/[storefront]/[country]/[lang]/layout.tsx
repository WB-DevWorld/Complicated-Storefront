import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import "@/app/style.css"
import { Brand, Shell } from "@/components"
import { countryName, languagesFor } from "@/lib/countries"
import { type Params, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { shop, country } = await where(params)
  return {
    title: { default: `${shop.name} ${countryName(country, shop.defaultLanguage)}`, template: `%s | ${shop.name}` },
    manifest: `${shop.publicPath}/manifest.webmanifest`,
    robots: shop.indexedCountries.includes(country) ? undefined : { index: false, follow: true },
  }
}

export default async function Layout({ children, params }: { children: ReactNode; params: Params }) {
  const { shop, country, lang, t, path } = await where(params)
  const { phone, whatsapp, email } = shop.brand
  return <Shell shop={shop} lang={`${lang}-${country.toUpperCase()}`}>
    <header className="top"><div className="wrap">
      <Brand shop={shop} href={path} />
      <form action={path} role="search"><input type="search" name="q" aria-label={t.search} placeholder={t.search} /><button>{t.go}</button></form>
      <nav>
        <Link href={`${path}/basket`} prefetch={false}>{t.basket}</Link>
        <a href={shop.publicPath || "/"}>{t.country}: {countryName(country, lang)}</a>
        {languagesFor(shop, country).filter((l) => l !== lang).map((l) => <a key={l} hrefLang={l} href={`${shop.publicPath}/${country}/${l}`}>{l.toUpperCase()}</a>)}
      </nav>
    </div></header>
    <main className="wrap">{children}</main>
    <footer><div className="wrap row">
      <strong>{shop.name}</strong>
      {phone && <a href={`tel:${phone}`}>{phone}</a>}
      {whatsapp && <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a>}
      {email && <a href={`mailto:${email}`}>{email}</a>}
    </div></footer>
  </Shell>
}

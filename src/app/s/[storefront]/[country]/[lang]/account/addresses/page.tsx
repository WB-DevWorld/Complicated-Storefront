import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { asCustomer, hasCustomers } from "@/auth/customer"
import { Back, CantCheck, customerPart } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { Notice } from "@/components"
import { RegionField } from "@/components/region"
import { countryName } from "@/lib/countries"
import { savedAddresses } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.yourAddresses, robots: { index: false } }
}
export default async function Addresses({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, country, lang, t, path } = w
  if (!hasCustomers(shop)) notFound()
  const here = `${path}/account/addresses`
  const s = await signedIn(w, here)
  if (s.state !== "active") return <CantCheck w={w} path={here} />
  const error = one((await searchParams).error)
  const box = (name: string, label: string, autoComplete: string, required = true, type = "text") =>
    <label>{label}<input name={name} type={type} autoComplete={autoComplete} required={required} maxLength={200} /></label>
  return <>
    <Back href={`${path}/account`}>{t.yourAccount}</Back>
    <h1>{t.yourAddresses}</h1><Notice t={t} code={error} />
    {await customerPart(w, async () => (await asCustomer(shop, s.person, (token) => savedAddresses(shop, token))).filter((a) => a.country_code === country), (list) => <>
      {list.length === 0 && <p className="panel">{t.noAddresses}</p>}
      {list.map((a) => <form className="panel" key={a.id} method="post" action={`${here}/remove`}>
        <p>{a.first_name} {a.last_name}<br />{a.address_1}{a.address_2 && <><br />{a.address_2}</>}<br />{a.city}{a.province && `, ${a.province}`}<br />{a.phone}</p>
        <input type="hidden" name="id" value={a.id} /><button className="plain">{t.removeAddress}</button>
      </form>)}
      <details className="panel" open={Boolean(error)}><summary>{t.addAddress}</summary>
        <form className="form" method="post" action={`${here}/save`}>
          {box("first_name", t.first, "given-name")}{box("last_name", t.last, "family-name")}{box("phone", t.phone, "tel", true, "tel")}
          {box("address_1", t.street, "address-line1")}{box("address_2", t.street2, "address-line2", false)}{box("city", t.city, "address-level2")}
          <RegionField country={country} t={t} />{box("postal_code", t.postal, "postal-code", false)}
          <p>{t.country}: {countryName(country, lang)}</p><button>{t.saveAddress}</button>
        </form>
      </details>
    </>)}
  </>
}

import type { Metadata } from "next"
import { Notice } from "@/components"
import { checkoutBasket } from "@/lib/basket"
import { stationOf } from "@/lib/delivery"
import { countryName } from "@/lib/countries"
import { one, type Params, type Search } from "@/lib/page"

export const metadata: Metadata = { robots: { index: false } }
export default async function Details({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { country, lang, t, path, c } = await checkoutBasket(params)
  const a = c.shipping_address ?? {}
  const box = (name: string, label: string, value: string | null | undefined, autoComplete: string, required = true, type = "text") =>
    <label>{label}<input name={name} type={type} defaultValue={value ?? ""} autoComplete={autoComplete} required={required} maxLength={200} /></label>
  return <>
    <h1>{t.address}</h1><Notice t={t} code={one((await searchParams).error)} />
    <form className="form panel" method="post" action={`${path}/checkout/save-address`}>
      {box("email", t.email, c.email, "email", true, "email")}
      {box("first_name", t.first, a.first_name, "given-name")}
      {box("last_name", t.last, a.last_name, "family-name")}
      {box("phone", t.phone, a.phone, "tel", true, "tel")}
      {box("address_1", t.street, a.address_1, "address-line1")}
      {box("address_2", t.street2, stationOf(a.address_2).rest, "address-line2", false)}
      {box("city", t.city, a.city, "address-level2")}
      {box("province", t.province, a.province, "address-level1")}
      {box("postal_code", t.postal, a.postal_code, "postal-code", false)}
      <p>{t.country}: {countryName(country, lang)}</p>
      <button>{t.next}</button>
    </form>
  </>
}

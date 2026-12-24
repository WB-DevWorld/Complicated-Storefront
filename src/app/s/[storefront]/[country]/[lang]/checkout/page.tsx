import type { Metadata } from "next"
import Link from "next/link"
import { checkoutPerson, SignInAtCheckout } from "@/auth/checkout"
import { Notice } from "@/components"
import { Part, Summary, Way } from "@/components/checkout"
import { checkoutBasket } from "@/lib/basket"
import { stationOf } from "@/lib/delivery"
import { countryName } from "@/lib/countries"
import { one, type Params, type Search } from "@/lib/page"
import { countBasket } from "@/measure/tally"

export const metadata: Metadata = { robots: { index: false } }
export default async function Details({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await checkoutBasket(params)
  const { country, lang, t, path, c } = w
  countBasket(w, "address", c.id)
  const asked = await searchParams
  const { canSignIn, canSave, email, saved } = await checkoutPerson(w)
  // The address picked here, or the order's own, or the one saved last.
  const picked = saved.find((s) => s.id === one(asked.address))
  const a = picked ?? (c.shipping_address?.address_1 ? c.shipping_address : saved.at(-1)) ?? c.shipping_address ?? {}
  const box = (name: string, label: string, value: string | null | undefined, autoComplete: string, required = true, type = "text", whole = false) =>
    <label className={whole ? "whole" : undefined}>{label}<input name={name} type={type} defaultValue={value ?? ""} autoComplete={autoComplete} required={required} maxLength={200} /></label>
  return <>
    <Way w={w} at={1} /><Part w={w} n={1} />
    <h1>{t.address}</h1><Notice t={t} code={one(asked.error)} />
    {canSignIn && <SignInAtCheckout w={w} path={`${path}/checkout`} />}
    {saved.length > 1 && <nav className="panel" aria-label={t.yourAddresses}><p>{t.yourAddresses}</p><ul>
      {saved.map((s) => <li key={s.id}><Link href={`${path}/checkout?address=${encodeURIComponent(s.id)}`} prefetch={false} aria-current={picked?.id === s.id || undefined}>{s.first_name} {s.last_name}, {s.address_1}, {s.city}</Link></li>)}
    </ul></nav>}
    <div className="till">
    <form className="form panel boxes" key={picked?.id} method="post" action={`${path}/checkout/save-address`}>
      {box("email", t.email, c.email ?? email, "email", true, "email", true)}
      {box("first_name", t.first, a.first_name, "given-name")}
      {box("last_name", t.last, a.last_name, "family-name")}
      {box("phone", t.phone, a.phone, "tel", true, "tel")}
      {box("address_1", t.street, a.address_1, "address-line1", true, "text", true)}
      {box("address_2", t.street2, stationOf(a.address_2).rest, "address-line2", false, "text", true)}
      {box("city", t.city, a.city, "address-level2")}
      {box("province", t.province, a.province, "address-level1")}
      {box("postal_code", t.postal, a.postal_code, "postal-code", false)}
      <p className="whole">{t.country}: {countryName(country, lang)}</p>
      {canSave && <label className="radio whole"><input type="checkbox" name="keep" value="1" /><span>{t.keepAddress}</span></label>}
      <button className="whole">{t.next}</button>
    </form>
    <Summary w={w} of={{ ...c, total: c.item_total }} edit /></div>
  </>
}

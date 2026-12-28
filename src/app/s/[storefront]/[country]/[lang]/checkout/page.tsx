import type { Metadata } from "next"
import Link from "next/link"
import { checkoutPerson, JoinAtCheckout, SignInAtCheckout } from "@/auth/checkout"
import { Notice } from "@/components"
import { CheckoutTop, Parts, Summary, Way } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { RegionField } from "@/components/region"
import { Icon } from "@/components/icons"
import { checkoutBasket } from "@/lib/basket"
import { buyerOf } from "@/lib/buyer"
import { stationOf } from "@/lib/delivery"
import { hasPostcodes, needsPostcode, provinceWord } from "@/lib/regions"
import { countryName } from "@/lib/countries"
import { one, type Params, type Search, where } from "@/lib/page"
import { type Box, BOXES, typedBefore } from "@/lib/typed"
import { countBasket } from "@/measure/tally"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: `${t.checkout}: ${t.address}`, robots: { index: false } }
}
export default async function Details({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await checkoutBasket(params)
  const { country, lang, t, path, c } = w
  countBasket(w, "address", c.id)
  const asked = await searchParams
  const { canSignIn, canSave, email, saved, stranger } = await checkoutPerson(w)
  // The address picked here, or the order's own, or the one saved last.
  const picked = saved.find((s) => s.id === one(asked.address))
  const typed = one(asked.error) === "details" ? await typedBefore(w.shop, country) : undefined, wrong = typed?.wrong ?? {}, first = BOXES.find((b) => wrong[b])
  const a = picked ?? (c.shipping_address?.address_1 ? c.shipping_address : saved.at(-1)) ?? c.shipping_address ?? {}
  // Without postcodes one box takes the address, a landmark or both. A second line is there only for an address that has one.
  const postal = hasPostcodes(country), more = stationOf(a.address_2).rest, second = postal || Boolean(typed?.values.address_2 || more), street = second ? t.street : t.streetOnly, code = needsPostcode(country), line2 = code ? t.street2Abroad : t.street2
  const buyer = buyerOf(c)
  const labels: Record<Box, string> = { name: t.fullName, phone: t.phone, email: t.email, address_1: street, address_2: line2, city: t.city, province: provinceWord(country, t), postal_code: code ? t.postcode : t.postal, business: t.buyerName, tin: t.buyerTin }
  const faulty = (name: Box) => (wrong[name] ? { "aria-invalid": true, "aria-describedby": `wrong-${name}`, autoFocus: name === first } : {})
  // Not read as part of the box's name, but as what is said about it.
  const Wrong = ({ name }: { name: Box }) => wrong[name] && <span className="wrong" id={`wrong-${name}`} aria-hidden>{t[`w_${wrong[name]}`]}</span>
  const box = (name: Box, label: string, value: string | null | undefined, autoComplete: string, required = true, type = "text", whole = false) =>
    <label className={whole ? "whole" : undefined}>{label}<input name={name} type={type} defaultValue={typed?.values[name] ?? value ?? ""} autoComplete={autoComplete} required={required} maxLength={200} {...faulty(name)} /><Wrong name={name} /></label>
  return <>
    <CheckoutTop w={w} /><Way w={w} at={1} />{first ? <p className="notice" role="alert">{t.checkBoxes} {BOXES.filter((b) => wrong[b]).map((b) => labels[b]).join(", ")}.</p> : <Notice t={t} code={one(asked.error)} />}
    {canSignIn && <SignInAtCheckout w={w} path={`${path}/checkout`} />}
    {stranger && <JoinAtCheckout w={w} />}
    {saved.length > 1 && <nav className="panel" aria-label={t.yourAddresses}><p>{t.yourAddresses}</p><ul>
      {saved.map((s) => <li key={s.id}><Link href={`${path}/checkout?address=${encodeURIComponent(s.id)}`} prefetch={false} aria-current={picked?.id === s.id || undefined}>{s.first_name} {s.last_name}, {s.address_1}, {s.city}</Link></li>)}
    </ul></nav>}
    <div className="till">
    <Summary w={w} of={c} edit />
    <Parts w={w} at={1}><form className="form boxes" key={picked?.id} method="post" action={`${path}/checkout/save-address`}>
      {box("name", t.fullName, [a.first_name, a.last_name].filter(Boolean).join(" "), "name", true, "text", !postal)}
      {box("phone", t.phone, a.phone, "tel", true, "tel")}
      {box("email", t.email, c.email ?? email, "email", true, "email")}
      {box("address_1", street, a.address_1, "address-line1", true, "text", true)}
      {second && box("address_2", line2, more, "address-line2", false, "text", true)}
      {box("city", t.city, a.city, "address-level2")}
      <RegionField country={country} t={t} value={typed?.values.province ?? a.province} more={faulty("province")}><Wrong name="province" /></RegionField>
      {postal && box("postal_code", labels.postal_code, a.postal_code, "postal-code", code)}
      <p className="whole">{t.country}: {countryName(country, lang)}</p>
      {w.shop.buyerDetails && <details className="whole for-business" open={Boolean(buyer || typed?.values.business || typed?.values.tin || wrong.business || wrong.tin)}><summary>{t.buyerAsk}<Icon name="next" /></summary>
        <p className="soft">{t.buyerWhy}</p>
        {box("business", t.buyerName, buyer?.business_name, "organization", false)}
        {box("tin", t.buyerTin, buyer?.tin, "off", false)}
      </details>}
      {canSave && <label className="radio whole"><input type="checkbox" name="keep" value="1" defaultChecked={typed?.keep} /><span>{t.keepAddress}</span></label>}
      <button className="whole">{t.next}</button>
    </form><PageLinks w={w} of={["privacy", "contact"]} /></Parts></div>
  </>
}

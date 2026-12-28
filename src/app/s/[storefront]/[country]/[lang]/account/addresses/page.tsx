import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { asCustomer, hasCustomers } from "@/auth/customer"
import { Area } from "@/auth/area"
import { CantCheck, customerPart } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { Icon, Notice } from "@/components"
import { RegionField } from "@/components/region"
import { countryName } from "@/lib/countries"
import { type SavedAddress, savedAddresses } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { hasPostcodes, needsPostcode } from "@/lib/regions"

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
  const postal = hasPostcodes(country), asked = await searchParams, error = one(asked.error), change = one(asked.change)
  const form = (was?: SavedAddress) => {
    const box = (name: "name" | "phone" | "address_1" | "address_2" | "city" | "postal_code", label: string, autoComplete: string, required = true, type = "text") =>
      <label>{label}<input name={name} type={type} autoComplete={autoComplete} required={required} maxLength={200} defaultValue={was && (name === "name" ? `${was.first_name} ${was.last_name}`.trim() : was[name] ?? "")} /></label>
    return <form className="form" method="post" action={`${here}/save`}>
      {was && <input type="hidden" name="id" value={was.id} />}
      {box("name", t.fullName, "name")}{box("phone", t.phone, "tel", true, "tel")}
      {box("address_1", postal ? t.street : t.streetOnly, "address-line1")}{postal && box("address_2", needsPostcode(country) ? t.street2Abroad : t.street2, "address-line2", false)}{box("city", t.city, "address-level2")}
      <RegionField country={country} t={t} value={was?.province} />{postal && box("postal_code", needsPostcode(country) ? t.postcode : t.postal, "postal-code", needsPostcode(country))}
      <p>{t.country}: {countryName(country, lang)}</p>
      <p className="row"><button>{t.saveAddress}</button>{was && <Link href={here} prefetch={false}>{t.cancelChange}</Link>}</p>
    </form>
  }
  return <Area w={w} title={t.yourAddresses} at="/addresses">
    <Notice t={t} code={error} />
    {await customerPart(w, async () => (await asCustomer(shop, s.person, (token) => savedAddresses(shop, token))).filter((a) => a.country_code === country), (list) => {
      const changing = list.find((a) => a.id === change)
      if (changing) return <section className="panel"><h2>{t.changeAddressTitle}</h2>{form(changing)}</section>
      return <>
        {list.length === 0 && <div className="panel me-none"><Icon name="place" /><h2>{t.noAddresses}</h2><p>{t.pointAddresses}</p></div>}
        {list.length > 0 && <ul className="me-places-of">{list.map((a) => <li className="panel" key={a.id}>
          <address><strong>{a.first_name} {a.last_name}</strong><br />{a.address_1}{a.address_2 && <><br />{a.address_2}</>}<br />{a.city}{a.province && `, ${a.province}`}<br />{a.phone}</address>
          <div className="row"><Link href={`${here}?change=${encodeURIComponent(a.id)}`} prefetch={false}>{t.changeAddress}<span className="unseen">: {a.address_1}</span></Link>
            <form method="post" action={`${here}/remove`}><input type="hidden" name="id" value={a.id} /><button className="plain">{t.removeAddress}<span className="unseen">: {a.address_1}</span></button></form></div>
        </li>)}</ul>}
        <details className="panel" open={Boolean(error)}><summary>{t.addAddress}<Icon name="next" /></summary>{form()}</details>
      </>
    })}
  </Area>
}

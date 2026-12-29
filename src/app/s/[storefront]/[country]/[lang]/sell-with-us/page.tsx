import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Notice } from "@/components"
import { Once } from "@/components/catalogue/once"
import { PageLinks } from "@/components/page-links"
import { countryName, openCountries } from "@/lib/countries"
import { joinDraft, joinSent, newJoinMark, takesOf } from "@/lib/joining"
import { one, type Params, type Search, where } from "@/lib/page"
import { ANSWERED, EMAIL, type JoinTold, KINDS, NAME, SELLS, UNANSWERED } from "@/settings/joining"
import { fill } from "@/text/seo"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  // Not for search engines yet: whoever is meant to ask gets here by a link, and programs that fill in forms find fewer.
  return { title: (await where(params)).t.joinUs, robots: { index: false, follow: true } }
}
/** A business asks to sell in this shop or to open a store of its own. There only while the platform's owner has it switched on. */
export default async function SellWithUs({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, country, lang, t, path } = w, s = await searchParams
  let takes: JoinTold | null
  try { takes = await takesOf(shop) } catch { return <><h1>{t.joinUs}</h1><p role="alert">{t.joinAway}</p><p><Link href={path} prefetch={false}>{t.joinBack}</Link></p></> }
  if (!takes) notFound()
  if (joinSent(shop, one(s.sent))) return <div className="panel" role="status"><h1>{t.joinSent}</h1><p>{t.joinSentBody}</p><p><Link className="button" href={path} prefetch={false}>{t.joinBack}</Link></p></div>
  const typed = (await joinDraft(shop)) ?? {}, kinds = KINDS.filter((k) => takes[k]), asked = one(s.for), chosen = typed.kind || (kinds.length === 1 ? kinds[0] : kinds.find((k) => k === asked)), error = one(s.error)
  const list = new Intl.ListFormat(lang, { type: "disjunction" }).format(takes.countries.map((c) => countryName(c, lang)).sort((a, b) => a.localeCompare(b, lang)))
  return <><h1>{t.joinUs}</h1>
    <Notice t={t} code={error} />
    <p>{t.joinIntro}</p><p>{t.joinNothingYet}</p>
    <Once className="panel form returning" method="post" action={`${path}/sell-with-us/send`}>
      <input type="hidden" name="mark" value={typed.mark || newJoinMark(shop)} />
      <fieldset><legend>{t.joinWhat}</legend>{kinds.map((k) => <label key={k} className="radio"><input type="radio" name="kind" value={k} required defaultChecked={chosen === k} /> {fill(t[`join_${k}`], { shop: shop.name })}</label>)}
        {takes.store && takes.countries.length > 0 && <p className="soft">{fill(t.joinStoreWhere, { list })}</p>}</fieldset>
      <label>{t.joinBusiness}<input name="business" required minLength={2} maxLength={NAME} autoComplete="organization" defaultValue={typed.business} /></label>
      <label>{t.joinCountry}<select name="country" required defaultValue={typed.country || country.toUpperCase()}>{openCountries(shop, lang).map((c) => <option key={c.code} value={c.code.toUpperCase()}>{c.name}</option>)}</select></label>
      <label>{t.joinEmail}<input name="email" type="email" required maxLength={EMAIL} autoComplete="email" defaultValue={typed.email} /></label>
      <label>{t.joinSells}<textarea name="sells" rows={4} required minLength={3} maxLength={SELLS} defaultValue={typed.sells} aria-describedby="join-sells" /><span id="join-sells" className="soft">{t.joinSellsHelp}</span></label>
      <label className="trap" aria-hidden="true">{t.joinTrap}<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <p className="soft">{fill(t.joinKept, { waits: String(UNANSWERED), done: String(ANSWERED) })}</p>
      <button>{t.joinSend}</button><PageLinks w={w} of={["privacy"]} />
    </Once></>
}

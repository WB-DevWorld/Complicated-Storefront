import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { canSignIn, SignInAtCheckout } from "@/auth/checkout"
import { Notice } from "@/components"
import { Part, Summary, Way } from "@/components/checkout"
import { addressDone, checkoutBasket } from "@/lib/basket"
import { wordsFor } from "@/lib/delivery"
import { deliveries, taxes } from "@/lib/medusa"
import { money } from "@/lib/money"
import { one, type Params, type Search } from "@/lib/page"
import { countBasket } from "@/measure/tally"

export const metadata: Metadata = { robots: { index: false } }
export default async function Pay({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await checkoutBasket(params)
  const { shop, lang, t, path, url, c, sellers } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  if (!c.shipping_methods.length) redirect(`${url}/checkout/delivery`)
  countBasket(w, "pay", c.id)
  const [tax, choices] = await Promise.all([taxes(shop, c.id), lang === "en" ? [] : deliveries(shop, c.id)])
  const chosen = choices.find((o) => o.id === c.shipping_methods[0]!.shipping_option_id)
  const delivery = chosen ? wordsFor(chosen, t, lang).name : c.shipping_methods[0]!.name
  const m = (n: number) => money(n, c.currency_code, lang)
  const a = c.shipping_address!
  return <>
    <Way w={w} at={1} /><Part w={w} n={3} />
    <h1>{t.pay}</h1><Notice t={t} code={one((await searchParams).error)} />
    {await canSignIn(w) && <SignInAtCheckout w={w} path={`${path}/checkout/pay`} />}
    <div className="till">
      <Summary w={w} of={c} edit delivery={<>{delivery} <Link href={`${path}/checkout/delivery`}>{t.change}<span className="unseen"> ({t.delivery})</span></Link></>}>
        {sellers.length > 0 && <p className="soft">{t.soldBy} {sellers.join(", ")}</p>}
        {tax.length > 0 && <p className="soft">{t.taxIn}: {tax.map((x) => `${x.name} ${x.rate}% ${m(x.amount)}`).join(", ")}</p>}
      </Summary>
      <div>
        <section className="panel"><h2>{t.deliverTo}</h2>
          <p>{a.first_name} {a.last_name}<br />{a.address_1}{a.address_2 && <><br />{a.address_2}</>}<br />{a.city}, {a.province}<br />{a.phone}<br />{c.email}</p>
          <Link href={`${path}/checkout`}>{t.change}<span className="unseen"> ({t.address})</span></Link></section>
        <form className="form panel" method="post" action={`${path}/checkout/start`}><h2>{t.payWith}</h2>
          <input type="hidden" name="total" value={c.total} />
          {shop.payments.map((p, i) => <label className="radio" key={p.provider}><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><span>{p.label[lang] ?? p.label[shop.defaultLanguage]}</span></label>)}
          <button>{t.payNow} {m(c.total)}</button>
        </form>
      </div>
    </div>
  </>
}

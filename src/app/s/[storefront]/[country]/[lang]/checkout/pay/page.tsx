import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { canSignIn, SignInAtCheckout } from "@/auth/checkout"
import { Notice } from "@/components"
import { addressDone, checkoutBasket } from "@/lib/basket"
import { wordsFor } from "@/lib/delivery"
import { deliveries, taxes } from "@/lib/medusa"
import { money } from "@/lib/money"
import { one, type Params, type Search } from "@/lib/page"

export const metadata: Metadata = { robots: { index: false } }
export default async function Pay({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await checkoutBasket(params)
  const { shop, lang, t, path, url, c, sellers } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  if (!c.shipping_methods.length) redirect(`${url}/checkout/delivery`)
  const [tax, choices] = await Promise.all([taxes(shop, c.id), lang === "en" ? [] : deliveries(shop, c.id)])
  const chosen = choices.find((o) => o.id === c.shipping_methods[0]!.shipping_option_id)
  const delivery = chosen ? wordsFor(chosen, t, lang).name : c.shipping_methods[0]!.name
  const m = (n: number) => money(n, c.currency_code, lang)
  const a = c.shipping_address!
  return <>
    <h1>{t.pay}</h1><Notice t={t} code={one((await searchParams).error)} />
    {await canSignIn(w) && <SignInAtCheckout w={w} path={`${path}/checkout/pay`} />}
    <div className="two">
      <div className="panel"><table><tbody>
        {c.items.map((i) => <tr key={i.id}><td>{i.quantity} × {i.product_title} <span className="soft">{i.variant_title}, {m(i.unit_price)} {t.each}</span></td><td>{m(i.total)}</td></tr>)}
        <tr><td>{t.delivery}: {delivery} <Link href={`${path}/checkout/delivery`}>{t.change}</Link></td><td>{m(c.shipping_total)}</td></tr>
        <tr><th scope="row">{t.total}</th><td className="price">{m(c.total)}</td></tr>
        {sellers.length > 0 && <tr className="soft"><td colSpan={2}>{t.soldBy} {sellers.join(", ")}</td></tr>}
        {tax.map((x) => <tr className="soft" key={x.code}><td>{t.taxIn}: {x.name} {x.rate}%</td><td>{m(x.amount)}</td></tr>)}
      </tbody></table></div>
      <div className="panel">
        <p>{a.first_name} {a.last_name}<br />{a.address_1}{a.address_2 && <><br />{a.address_2}</>}<br />{a.city}, {a.province}<br />{a.phone}<br />{c.email}<br /><Link href={`${path}/checkout`}>{t.change}</Link></p>
        <form className="form" method="post" action={`${path}/checkout/start`}>
          <input type="hidden" name="total" value={c.total} />
          {shop.payments.map((p, i) => <label className="radio" key={p.provider}><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><span>{p.label[lang] ?? p.label[shop.defaultLanguage]}</span></label>)}
          <button>{t.payNow} {m(c.total)}</button>
        </form>
      </div>
    </div>
  </>
}

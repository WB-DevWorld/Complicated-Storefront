import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { canSignIn, SignInAtCheckout } from "@/auth/checkout"
import { Notice } from "@/components"
import { addressLines, Parts, Summary, Way } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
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
  return <>
    <Way w={w} at={1} /><Notice t={t} code={one((await searchParams).error)} />
    {await canSignIn(w) && <SignInAtCheckout w={w} path={`${path}/checkout/pay`} />}
    <div className="till">
      <Summary w={w} of={c} edit delivery={delivery}>
        {sellers.length > 0 && <p className="soft">{t.soldBy} {sellers.join(", ")}</p>}
        {tax.length > 0 && <p className="soft">{t.taxIn}: {tax.map((x) => `${x.name} ${x.rate}% ${m(x.amount)}`).join(", ")}</p>}
      </Summary>
      <Parts w={w} at={3} done={[addressLines(c.shipping_address!, c.email), <p key="delivery">{delivery} <span className="price">{m(c.shipping_total)}</span></p>]}>
        <form className="form" method="post" action={`${path}/checkout/start`}>
          <input type="hidden" name="total" value={c.total} />
          {shop.payments.map((p, i) => <label className="radio" key={p.provider}><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><span>{p.label[lang] ?? p.label[shop.defaultLanguage]}</span></label>)}
          <button>{t.payNow} {m(c.total)}</button>
        </form>
        <PageLinks w={w} of={["returns", "privacy", "contact"]} />
      </Parts>
    </div>
  </>
}

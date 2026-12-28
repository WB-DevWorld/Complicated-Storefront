import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { CheckoutTop, Summary, Way } from "@/components/checkout"
import { chargedIn, chargeOf } from "@/lib/abroad"
import { checkoutBasket } from "@/lib/basket"
import { openPayment, paymentPage } from "@/lib/medusa"
import { currencyName, money } from "@/lib/money"
import { type Params, where } from "@/lib/page"
import { fill } from "@/text/seo"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: `${t.checkout}: ${t.amountTitle}`, robots: { index: false } }
}
/** The last step before a payment page that takes another currency than the basket's: the exact amount, from Medusa. */
export default async function Amount({ params }: { params: Params }) {
  const w = await checkoutBasket(params), { shop, lang, t, url, c } = w
  const open = openPayment(c), way = shop.payments.find((p) => p.provider === open?.provider_id), currency = chargedIn(way, c.currency_code), page = paymentPage(open)
  if (!open || !way || !currency || !page) redirect(`${url}/checkout/pay`)
  const charge = chargeOf(open, currency, c.total)
  // Without the exact amount nobody is sent to pay a surprise.
  if (!charge || !way.hosts.includes(new URL(page).host)) {
    console.error(JSON.stringify({ event: "charge_unclear", storefront: shop.id, cart: c.id, provider: way.provider }))
    redirect(`${url}/checkout/pay?error=pay_no_answer`)
  }
  const amount = money(charge.amount, charge.currency, lang), day = new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(charge.day))
  const rate = new Intl.NumberFormat(lang, { style: "currency", currency: charge.currency.toUpperCase(), currencyDisplay: "code", maximumFractionDigits: 4 }).format(charge.rate)
  return <>
    <CheckoutTop w={w} /><Way w={w} at={1} />
    <div className="till">
      <Summary w={w} of={c} edit />
      <section className="panel"><h1>{t.amountTitle}</h1>
        <p>{fill(t.amountBody, { currency: currencyName(charge.currency, lang) })}</p>
        <p className="price"><strong>{amount}</strong></p>
        <p>{fill(t.amountRate, { total: money(c.total, c.currency_code, lang), date: day, one: money(1, c.currency_code, lang), rate })}</p>
        <p className="soft">{t.amountBank}</p>
        <p><a className="button" href={page} rel="noreferrer">{t.amountGo}</a></p>
      </section>
    </div>
  </>
}

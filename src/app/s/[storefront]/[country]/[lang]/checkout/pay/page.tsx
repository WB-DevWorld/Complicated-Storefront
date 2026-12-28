import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { canSignIn, SignInAtCheckout } from "@/auth/checkout"
import { signInPath } from "@/auth/session"
import { Notice } from "@/components"
import { Arrives } from "@/components/arrives"
import { addressLines, Code, CheckoutTop, Parts, Summary, Way } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { chargedIn, toldAbroad, waysToPay } from "@/lib/abroad"
import { buyerOf } from "@/lib/buyer"
import { addressDone, checkoutBasket, choicesFor, daysPromised, stillToChoose } from "@/lib/basket"
import { codesOf } from "@/lib/discount"
import { clockOf, riderPaid, shortFor, toRider } from "@/lib/delivery"
import { MOMO } from "@/lib/config"
import { taxes, waysOn } from "@/lib/medusa"
import { currencyName, money } from "@/lib/money"
import { fill } from "@/text/seo"
import { one, type Params, type Search, where } from "@/lib/page"
import { soldLine } from "@/lib/seller"
import { countBasket } from "@/measure/tally"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: `${t.checkout}: ${t.payment}`, robots: { index: false } }
}
export default async function Pay({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await checkoutBasket(params)
  const { shop, country, lang, t, path, url, c, sellers, by } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  if (!c.shipping_methods.length) redirect(`${url}/checkout/delivery`)
  const [tax, choices] = await Promise.all([taxes(shop, c.id), choicesFor(shop, c, w)])
  const again = stillToChoose(shop, c, choices)
  // A setting, the region or the basket changed after it was chosen.
  if (again) redirect(url + again)
  countBasket(w, "pay", c.id)
  const error = one((await searchParams).error), price = c.original_shipping_total ?? c.shipping_total
  const now = Date.now(), day = daysPromised(w, choices, now), several = choices.length > 1
  const pays = waysToPay(shop, c.currency_code, country), told = toldAbroad(w, c.currency_code)
  const m = (n: number) => money(n, c.currency_code, lang)
  const ways = choices.map((x) => {
    const from = several ? x.seller ? [x.seller] : [] : sellers, clock = clockOf(shop, x.chosen!, t, lang, x.options), way = waysOn(shop, c).find((s) => s.shipping_option_id === x.chosen!.id)!
    // Of one delivery the whole amount, as in the order in short beside it.
    const name = shortFor(x.chosen!, t, lang, from).name, rider = several ? toRider(way) : riderPaid(c), cost = several ? way.amount : price
    return { name, line: <p key={x.place ?? "delivery"}>{several && <><strong>{x.seller ?? t.sellerOther}</strong><br /></>}{name} <span className="price">{rider ? t.toRider : cost === 0 ? t.free : m(cost)}</span>{clock && <><br /><span className="soft"><Arrives terms={clock} now={now} /></span></>}</p> }
  })
  return <>
    <CheckoutTop w={w} /><Way w={w} at={1} /><Notice t={t} code={error} />
    {error === "own_sign_in" && <p className="panel"><a href={signInPath(w, `${path}/checkout/pay`, false, true)}>{t.ownSignInGo}</a></p>}
    {await canSignIn(w) && <SignInAtCheckout w={w} path={`${path}/checkout/pay`} />}
    <div className="till">
      <Summary w={w} of={c} edit by={by} delivery={several ? fill(t.sellersCount, { count: String(ways.length) }) : ways[0]!.name} open={error?.startsWith("code")}>
        <Code w={w} codes={codesOf(c)} at="pay" />
      </Summary>
      <Parts w={w} at={3} done={[addressLines(c.shipping_address!, c.email, buyerOf(c)), several ? <div key="delivery">{ways.map((x) => x.line)}</div> : ways[0]!.line]}>
        {/* Here and not in the order in short, which is folded on a phone: who sells is said where the customer pays. */}
        {sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}
        {tax.length > 0 && <p className="soft">{t.taxIn}: {tax.map((x) => `${x.name} ${x.rate}% ${m(x.amount)}`).join(", ")}</p>}
        {told.length > 0 && <p className="panel">{told.join(" ")}</p>}
        {!pays.length ? <p className="panel" role="status">{t.noPayment}</p> : <form className="form" method="post" action={`${path}/checkout/start`}>
          <input type="hidden" name="total" value={c.total} />{day && <input type="hidden" name="day" value={day} />}
          {pays.map((p, i) => <label className="radio" key={p.provider}><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><span>{p.label[lang] ?? p.label[shop.defaultLanguage]}{p.provider === MOMO && <small className="soft momo-note">{t.momoNote}</small>}{chargedIn(p, c.currency_code) && <small className="soft momo-note">{fill(t.chargedNote, { currency: currencyName(p.chargedIn!, lang) })}</small>}</span></label>)}
          <button>{t.payNow} {m(c.total)}</button>
        </form>}
        <PageLinks w={w} of={["returns", "privacy", "contact"]} />
      </Parts>
    </div>
  </>
}

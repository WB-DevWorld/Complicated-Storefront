import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AskUs, Way } from "@/components/checkout"
import { publicBase } from "@/lib/config"
import { cart, kindOf, openPayment, paymentReference } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { read } from "@/lib/session"
import { goodsGone } from "@/lib/settle"
import { fill } from "@/text/seo"

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: Search }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: one((await searchParams).for) === "gone" ? t.gone : t.waiting, robots: { index: false } }
}
export default async function Waiting({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, t, path } = w
  const again = <a className="button" href={`${shop.publicPath}/payment/return`}>{t.checkAgain}</a>
  if (one((await searchParams).for) === "gone") {
    // What this page adds is a help, not a condition: it says the same while Medusa is away.
    const id = (await read(shop, "pay"))?.split("/")[2], c = id ? await cart(shop, id).catch(() => null) : null
    // Paystack's own message to Medusa made the order after all.
    if (c?.completed_at) redirect(`${publicBase(shop)}/payment/return`)
    const reference = c && paymentReference(openPayment(c)), goods = c ? await goodsGone(w, c) : []
    return <><Way w={w} at={1} /><div className="panel" role="status"><h1>{t.gone}</h1><p>{t.goneBody}</p>
      {goods.length > 0 && <p>{t.goneGoods} <strong>{goods.map((i) => [i.product_title, kindOf(i)].filter(Boolean).join(", ")).join(" · ")}</strong></p>}
      <p>{t.gonePaid}</p>{reference && <p>{t.payReference} <strong>{reference}</strong></p>}
      <AskUs shop={shop} say={reference ? fill(t.goneAsk, { reference }) : undefined} />
      <p>{t.goneNotPaid}</p><p className="row"><a href={`${path}/basket`}>{t.basket}</a><a href={`${shop.publicPath}/payment/return`}>{t.checkAgain}</a></p></div></>
  }
  // Nothing was paid yet: this order comes before its money.
  if (one((await searchParams).for) === "order") return <><Way w={w} at={1} /><div className="panel"><h1>{t.momoMaking}</h1><p>{t.momoMakingBody}</p><p className="row">{again}</p><AskUs shop={shop} /></div></>
  return <><Way w={w} at={1} /><div className="panel"><h1>{t.waiting}</h1><p>{t.waitingBody}</p>
    <p className="row">{again}<a href={`${path}/checkout/pay`}>{t.backToPay}</a></p><p>{t.waitingLong}</p><AskUs shop={shop} />
    <p>{t.waitingNot} <a href={`${path}/basket`}>{t.basket}</a></p></div></>
}

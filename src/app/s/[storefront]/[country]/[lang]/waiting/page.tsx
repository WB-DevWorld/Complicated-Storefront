import type { Metadata } from "next"
import { AskUs, Way } from "@/components/checkout"
import { one, type Params, type Search, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: t.waiting, robots: { index: false } }
}
export default async function Waiting({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, t, path } = w
  const again = <a className="button" href={`${shop.publicPath}/payment/return`}>{t.checkAgain}</a>
  // Nothing was paid yet: this order comes before its money.
  if (one((await searchParams).for) === "order") return <><Way w={w} at={1} /><div className="panel"><h1>{t.momoMaking}</h1><p>{t.momoMakingBody}</p><p className="row">{again}</p><AskUs shop={shop} /></div></>
  return <><Way w={w} at={1} /><div className="panel"><h1>{t.waiting}</h1><p>{t.waitingBody}</p>
    <p className="row">{again}<a href={`${path}/checkout/pay`}>{t.backToPay}</a></p><p>{t.waitingLong}</p><AskUs shop={shop} /></div></>
}

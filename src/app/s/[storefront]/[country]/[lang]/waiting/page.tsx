import type { Metadata } from "next"
import { type Params, where } from "@/lib/page"

export const metadata: Metadata = { robots: { index: false } }
export default async function Waiting({ params }: { params: Params }) {
  const { shop, t, path } = await where(params)
  return <div className="panel"><h1>{t.waiting}</h1><p>{t.waitingBody}</p>
    <p className="row"><a className="button" href={`${shop.publicPath}/payment/return`}>{t.checkAgain}</a><a href={`${path}/checkout/pay`}>{t.backToPay}</a></p></div>
}

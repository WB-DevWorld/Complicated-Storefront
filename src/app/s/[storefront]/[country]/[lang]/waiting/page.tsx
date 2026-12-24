import type { Metadata } from "next"
import { AskUs, Way } from "@/components/checkout"
import { type Params, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: t.waiting, robots: { index: false } }
}
export default async function Waiting({ params }: { params: Params }) {
  const w = await where(params)
  const { shop, t, path } = w
  return <><Way w={w} at={1} /><div className="panel"><h1>{t.waiting}</h1><p>{t.waitingBody}</p>
    <p className="row"><a className="button" href={`${shop.publicPath}/payment/return`}>{t.checkAgain}</a><a href={`${path}/checkout/pay`}>{t.backToPay}</a></p><p>{t.waitingLong}</p><AskUs shop={shop} /></div></>
}

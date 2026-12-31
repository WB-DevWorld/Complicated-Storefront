import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Notice } from "@/components"
import { BuyAgain } from "@/components/again"
import { Once } from "@/components/catalogue/once"
import { AskUs, Summary, Way } from "@/components/checkout"
import { Clock, CopyNumber, PictureInput, Watch } from "@/components/momo"
import { followedOrder, type Momo, momo, order } from "@/lib/medusa"
import { type MomoState, stateOf } from "@/lib/momo"
import { money } from "@/lib/money"
import { openOrder, stillOpen } from "@/lib/order-link"
import { one, type Search, where } from "@/lib/page"
import { soldLine } from "@/lib/seller"
import { soldEach } from "@/lib/sold-by"

type Params = Promise<{ storefront: string; country: string; lang: string; link: string }>
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: t.payment, robots: { index: false, follow: false } }
}
/** The accounts that can be paid by hand are in Ghana, so the customer's clock is too. */
const hour = (at: string, lang: string) => new Date(at).toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit", timeZone: "Africa/Accra" })
/** Seconds left when Medusa first gives more time. */
const LAST = 300

/**
 * Where an order stands that is paid with Mobile Money by hand. It has the order's private address, so
 * it opens again on any device while the time runs. Like the order's page it says nothing about the
 * person; whoever has the link can only say that the money was sent.
 */
export default async function PayByHand({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, t, path, url } = w, { link } = await params
  const id = openOrder(shop, link), [o, whole] = id ? await Promise.all([followedOrder(shop, id), order(shop, id)]) : [null, null]
  const back = `${url}/order/${encodeURIComponent(link)}`
  if (!o || !whole || !stillOpen(o.created_at)) redirect(back)
  const m = await momo(shop, o.id, whole.email)
  // Staff stopped an order that was paid: nothing is being prepared, and the order's page says that the money goes back.
  if (!m || o.payment_status === "refunded") redirect(back)
  const state = stateOf(m, o.payment_status), each = await soldEach(shop, o), sellers = [...new Set(each.values())], here = `${path}/order/${link}`
  const error = state === "pay" ? one((await searchParams).error) : undefined
  return <><Way w={w} at={state === "paid" ? 2 : 1} />
    <div className="till">
      <div className="momo" data-state={state}>
        {(state === "pay" || state === "checking") && <Watch />}
        <Notice t={t} code={error} />
        <Said w={w} m={m} state={state} number={o.display_id} here={here} />
        {(state === "rejected" || state === "over") && <BuyAgain w={w} items={o.items} always />}
      </div>
      <Summary w={w} of={o} delivered by={shop.marketplace && sellers.length > 1 ? each : undefined}>{sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}</Summary>
    </div>
  </>
}

const TITLES = { pay: "momoNow", checking: "momoChecking", paid: "momoPaid", rejected: "momoRejected", over: "momoOver" } as const
function Said({ w, m, state, number, here }: { w: Awaited<ReturnType<typeof where>>; m: Momo; state: MomoState; number: number; here: string }) {
  const { shop, lang, t } = w, account = m.account
  const head = <><h1>{t[TITLES[state]]}</h1><p>{t.orderNo}: <strong>{number}</strong></p></>
  if (state === "paid") return <div className="panel" role="status">{head}<p>{t.momoPaidBody}</p><p><a className="button" href={here}>{t.follow}</a></p></div>
  if (state === "rejected") return <div className="panel" role="status">{head}<p>{t.momoRejectedBody}</p>{m.reason && <p>{t.momoReason} <q>{m.reason}</q></p>}<AskUs shop={shop} /></div>
  if (state === "over") return <div className="panel" role="status">{head}<p>{t.momoOverBody}</p><AskUs shop={shop} /></div>
  // Medusa says when somebody looks at it, by the hours that staff work. It speaks English only, and begins with what this page has said.
  const when = (lang === "en" && m.message?.replace(/^Thank you\..*? confirmation\. /, "")) || t.momoWhen
  if (state === "checking") return <div className="panel" role="status">{head}<p>{t.momoCheckingBody}</p><p>{when}</p>
    {m.transaction_id && <p>{t.momoIdEnds} <strong>{m.transaction_id.slice(-4)}</strong></p>}<p><a className="button" href={`${here}/pay`}>{t.checkAgain}</a></p><p className="soft">{t.momoBack}</p><AskUs shop={shop} /></div>
  return <>
    <div className="panel">{head}
      <p>{t.momoNotPaid} <strong>{hour(m.expires_at, lang)}</strong><Clock left={m.seconds_left} asks={[LAST, 0]} words={t.momoLeft} />.</p>
      {account ? <><p>1. {t.momoStep1}</p>
        <dl className="momo-to">
          <div><dt>{t.momoAmount}</dt><dd className="price">{money(m.amount, m.currency_code, lang)}</dd></div>
          <div><dt>{t.momoNumber}</dt><dd><strong className="price">{account.number}</strong> <CopyNumber value={account.number} words={{ copy: t.momoCopy, copied: t.shareCopied }} /></dd></div>
          <div><dt>{t.momoName}</dt><dd><strong>{account.name}</strong></dd></div>
          <div><dt>{t.momoNetwork}</dt><dd>{account.network}</dd></div>
        </dl><p>2. {t.momoStep2}</p></> : <><p className="notice">{t.momoNoAccount}</p><AskUs shop={shop} /></>}
      {m.can_extend ? <Once method="post" action={`${here}/pay/longer`}><button className="quiet">{t.momoLonger}</button> <span className="soft">{t.momoLongerWhy}</span></Once> : !m.extended && <p className="soft">{t.momoLongerLater}</p>}
      <p className="soft">{t.momoLeave}</p>
    </div>
    <Once className="panel form" method="post" encType="multipart/form-data" action={`${here}/pay/sent`}>
      <h2>{t.momoSentTitle}</h2>
      <label>{t.momoId}<input name="transaction_id" required minLength={6} maxLength={60} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="momo-id" /></label><p className="soft" id="momo-id">{t.momoIdHint}</p>
      <label>{t.momoShot}<PictureInput name="screenshot" required accept="image/png,image/jpeg,image/webp" aria-describedby="momo-shot" /></label><p className="soft" id="momo-shot">{t.momoShotHint} <strong>{t.momoPin}</strong></p>
      <button>{t.momoSend}</button>
      <p className="soft">{t.momoBack}</p>
    </Once>
    {account && <AskUs shop={shop} />}
  </>
}

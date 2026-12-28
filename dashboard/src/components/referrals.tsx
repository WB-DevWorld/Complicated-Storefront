import type { AdminViewServerProps } from "payload"
import { may, sees } from "../access"
import { type Fate, PAID, PERIODS, STATES, wish } from "../orders"
import { NotReached } from "../part"
import { broughtBy, canApprove, earningsOf, partnersElsewhere, partnersOf, SEES } from "../partners"
import { recordOf } from "../publish"
import { Back, frame, price, time } from "./orders"
import { PartnerForm } from "./partner-actions"
import { EarningsList, PartnerEarnings } from "./partner-earnings"
import { Button } from "./request-actions"
import { Badge, Card, Facts, n, Pick, Table, Tiles, type Tone } from "./work"

/** A shop's referral partners, and the orders that each one's code brought. What that earns them only while the back end keeps them (partner-earnings.tsx). */
const FATE: Record<Fate, [string, Tone]> = { paid: ["Counts", "on"], waiting: ["Not paid yet", "part"], look: ["Needs a look", "part"], lost: ["Cancelled or paid back", "off"], own: ["Their own order", "off"] }

export const ReferralsPage = (props: AdminViewServerProps) => frame(props, "referrals", "Referral partners", (x) => inside(x).catch((error: unknown) => {
  if (!(error instanceof NotReached)) throw error
  return <p role="alert" className="desk-bad">{error.message}</p>
}), SEES)
async function inside({ shop, asked, link, props }: Parameters<Parameters<typeof frame>[3]>[0]) {
  const { payload, user } = props.initPageResult.req, days = wish.days(asked("days"))
  const partners = await partnersOf(payload, shop.id), changes = may(user, shop.id, "referrals.manage"), path = `/shops/${shop.id}/partners`
  // Kept by the back end, they are changed on this page. This dashboard's own list has a form of its own.
  const here = !(await partnersElsewhere(payload)), one = asked("code"), partner = one ? partners.find((p) => p.code === one) : undefined, back = <Back to={link({ days })}>All partners</Back>
  if (one && !partner) return <>{back}<p role="alert">This shop has no partner with this code.</p></>
  if (!here && changes && asked("form")) return partner ? <><Back to={link({ code: partner.code, days })}>{partner.name}</Back>
    <Card title={`Change ${partner.name}`} icon="partners"><Facts list={[["Code", partner.code]]} /><PartnerForm path={path} to={link({ code: partner.code, days })} now={{ code: partner.code, name: partner.name, email: partner.email ?? null, until: partner.until ?? null, note: partner.note ?? null }} /></Card>
    <Card title="Delete"><p>The orders of this code are then of no partner. To stop somebody, choose a last day instead.</p><Button path={path} body={{ do: "remove", code: partner.code }} label="Delete the partner" ask={`Delete ${partner.name} and the code ${partner.code}? This can't be undone.`} to={link({ days })} /></Card></>
    : <>{back}<Card title="Add a partner" icon="partners"><p>Somebody who sends customers to the shop with a link of their own. This promises nobody a reward: a partner earns only by the terms that you write down afterwards on their own page.</p><PartnerForm path={path} to={link({ days })} /></Card></>
  const [{ orders, unknown, all, known, ordersUntil }, record] = [await broughtBy(payload, shop, partners, days), await recordOf(payload, shop.id, false) as Record<string, any> | undefined]
  const earned = await earningsOf(payload, shop, partner?.code)
  const today = new Date().toISOString().slice(0, 10), ended = (until?: string | null) => Boolean(until && until.slice(0, 10) < today)
  const count = (list: typeof orders, fate: Fate) => list.filter((o) => o.fate === fate).length
  /** Each currency by itself. An order whose goods can't be told apart from its tax says so, instead of being left out in silence. */
  const goods = (list: typeof orders) => {
    const paid = list.filter((o) => o.fate === "paid"), sums = new Map<string, number>()
    for (const o of paid) if (o.goods !== null) sums.set(o.currency, (sums.get(o.currency) ?? 0) + o.goods)
    const missing = paid.filter((o) => o.goods === null).length
    return <>{[...sums].map(([c, x]) => <div key={c}>{price(x, c)}</div>)}{missing > 0 && <small>{n(missing)} without an amount</small>}{!paid.length && "–"}</>
  }
  const cut = !all && <p role="alert" className="desk-bad">There are more orders in this time than can be counted at once. These are only the newest. Choose fewer days.</p>
  const period = (code?: string) => <Pick label="Days" list={PERIODS.map((d) => ({ name: `${d} days`, to: link({ days: d, code }), now: d === days }))} />

  if (partner) {
    const own = orders.filter((o) => o.code === partner.code), open = sees(user, shop.id, "orders.see")
    return <>{back}
      <header className="work-head"><h2>{partner.name}</h2><Badge tone={ended(partner.until) ? "off" : "on"}>{ended(partner.until) ? "Ended" : "Counts"}</Badge>{changes && <a className="desk-act" href={here ? `/admin/collections/referrers/${partner.id}` : link({ code: partner.code, days, form: 1 })}>Change</a>}</header>
      <Card title="Partner" icon="partners"><Facts list={[["Code", partner.code], ["Link", record?.publicOrigin && <code>{`${record.publicOrigin}${record.publicPath ?? ""}/?ref=${partner.code}`}</code>], ["Email", partner.email], ["Counts from", time(partner.createdAt)], ["Last day", partner.until?.slice(0, 10)], ["Note", partner.note]]} /></Card>
      {period(partner.code)}{cut}
      {!own.length ? <p className="work-none">No orders by this code in this time.</p> : open ? <Table columns={[{ name: "Order" }, { name: "Time (UTC)" }, { name: "Does it count?" }, { name: "Status" }, { name: "Payment" }, ...(shop.money ? [{ name: "Goods", num: true }] : [])]} rows={own.map((o) => ({ key: o.id, cells: [
        <a key="o" href={link({ order: o.id }, "orders")}>#{o.number ?? "?"}</a>, <time key="t" dateTime={o.at}>{time(o.at)}</time>, <Badge key="f" tone={FATE[o.fate][1]}>{FATE[o.fate][0]}</Badge>, STATES[o.status] ?? o.status, PAID[o.payment] ?? o.payment, ...(shop.money ? [price(o.goods, o.currency)] : [])] }))} />
        : <Tiles list={(Object.keys(FATE) as Fate[]).map((f) => ({ name: FATE[f][0], value: n(count(own, f)) }))} />}
      {earned?.partners[0] && <PartnerEarnings e={earned.partners[0]} until={earned.ordersUntil} path={path} money={shop.money} approves={canApprove(user, shop.id)} sets={changes} order={open ? (id) => link({ order: id }, "orders") : null} />}
      <p className="soft">Any page of the shop takes the code: put <code>?ref={partner.code}</code> after its address.</p></>
  }
  return <>
    {!record?.referrals && <p role="note">This shop doesn't follow referral links yet, so no new order gets a code. The platform owner switches it on in the shop's settings, under Countries and payment.</p>}
    <div className="work-bar">{period()}{changes && <a className="desk-act" href={here ? "/admin/collections/referrers/create" : link({ days, form: 1 })}>Add a partner</a>}</div>{cut}
    {!partners.length ? <p className="work-none">No partners yet.</p> : <>
      <Tiles list={[{ name: "Paid orders by partners", value: n(count(orders, "paid")) }, { name: "Not paid yet", value: n(count(orders, "waiting")) }, { name: "Need a look", value: n(count(orders, "look")), more: "Partly paid back, or a payment that went wrong" }]} />
      <Table columns={[{ name: "Partner" }, { name: "Code", label: true }, { name: "State" }, { name: "Paid", num: true, label: true }, { name: "Not paid yet", num: true, label: true }, { name: "Needs a look", num: true, label: true }, { name: "Don’t count", num: true, label: true }, ...(shop.money ? [{ name: "Goods, paid", num: true }] : [])]} rows={partners.map((p) => { const list = orders.filter((o) => o.code === p.code); return { key: p.code, cells: [
        <a key="p" href={link({ code: p.code, days })}>{p.name}</a>, p.code, <Badge key="s" tone={ended(p.until) ? "off" : "on"}>{ended(p.until) ? "Ended" : "Counts"}</Badge>, ...(["paid", "waiting", "look"] as const).map((f) => n(count(list, f))), n(count(list, "lost") + count(list, "own")), ...(shop.money ? [goods(list)] : [])] } })} /></>}
    {earned && partners.length > 0 && <EarningsList partners={partners} earned={earned.partners} money={shop.money} to={(code) => link({ code, days })} />}
    {unknown > 0 && <p>{unknown === 1 ? "1 more order has a code" : `${n(unknown)} more orders have codes`} that belonged to no partner on that day.</p>}
    {known !== undefined && <p className="soft">Worked out from the {known === 1 ? "1 order" : `${n(known)} orders`} of this time that the back end has heard of. {ordersUntil ? `Orders placed before ${time(ordersUntil)} (UTC) are all here. Newer ones may still be missing.` : "If the shop had more, some are missing here."}</p>}
    <p className="soft">Cancelled orders, those paid back and a partner’s own don’t count. Goods are counted after discounts, without tax and delivery. A code on an order is a hint, not a debt: goods can still come back, so pay a partner only once that time is over.{!earned && " This page works out no reward."}</p></>
}

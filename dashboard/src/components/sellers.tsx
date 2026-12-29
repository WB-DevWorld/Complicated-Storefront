import { notFound } from "next/navigation"
import type { AdminViewServerProps } from "payload"
import { isOwner, may } from "../access"
import { joiningOn } from "../joining"
import { NotReached } from "../part"
import { DETAILS, disputeOf, disputesOf, type ForStore, type marketsOf as Markets, marketsOf, ratingsOf, sellerOf, sellersOf, sellersOn } from "../sellers"
import { Back } from "./orders"
import { Button } from "./request-actions"
import { InboxForm, Invite, OfferForm, PlatformForm, TermsForm, WithReason } from "./seller-actions"
import { DisputeOf, Disputes, RatingsRead } from "./seller-disputes"
import { DETAIL, DRAFT, percent, shownOf, SIDE, STATE, stepOf, TONE } from "./seller-words"
import { dayOf, timeOf } from "./when"
import { Badge, Card, Facts, n, Pick, PickShop, Table, Work } from "./work"

/** For a marketplace's staff: who sells here, who wants to, and what new ones are offered. */
const VIEWS = [["", "Sellers", "sellers.manage"], ["disputes", "Disputes", "sellers.judge"], ["ratings", "Ratings", "sellers.judge"], ["terms", "Terms and settings", "sellers.manage"]] as const
type Shop = Awaited<ReturnType<typeof Markets>>[number]
type Inside = { shop: Shop; path: string; link: (more?: Record<string, string>) => string; boss: boolean }

export async function SellersPage(props: AdminViewServerProps) {
  if (!await sellersOn()) notFound()
  const { initPageResult: { req: { payload, user } }, searchParams } = props, asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? "")
  const shops = await marketsOf(payload, user), shop = shops.find((s) => s.key === asked("shop")) ?? shops[0], one = asked("seller"), quarrel = asked("dispute")
  if (!shop) return <Work props={props} title="Sellers"><p>In none of the shops you look after do other businesses sell, or they can't be reached right now.</p></Work>
  const link: Inside["link"] = (more = {}) => `/admin/sellers?${new URLSearchParams({ shop: shop.key, ...more })}`, x: Inside = { shop, path: `/shops/${shop.id}/sellers`, link, boss: isOwner(user) }
  // Two rights, and somebody can have only one: who sells here, and what customers and sellers quarrel about.
  const views = VIEWS.filter(([, , right]) => may(user, shop.id, right)), can = (right: (typeof VIEWS)[number][2]) => views.some((v) => v[2] === right), see = (views.find(([to]) => to === asked("see")) ?? views[0]!)[0]
  if ((one && !can("sellers.manage")) || (quarrel && !can("sellers.judge"))) notFound()
  let content: React.ReactNode
  try { content = one ? <One x={x} s={await sellerOf(shop.key, one)} /> : quarrel ? <DisputeOf path={x.path} back={link({ see: "disputes" })} d={await disputeOf(shop.key, quarrel)} boss={x.boss} /> : see === "disputes" ? <Disputes list={(await disputesOf(shop.key)).disputes} link={(id) => link({ see: "disputes", dispute: id })} seller /> : see === "ratings" ? <RatingsRead path={x.path} list={await ratingsOf(shop.key)} /> : see === "terms" ? await settings(x) : await list(x) } catch (error) {
    // What the back end says is for whoever asked: it can't be reached, or there is no such seller.
    if (!(error instanceof NotReached) && !(error instanceof Error && "isPublic" in error && error.isPublic)) throw error
    content = <>{one && <Back to={link()}>All sellers</Back>}{quarrel && <Back to={link({ see: "disputes" })}>All disputes</Back>}<p role="alert" className="desk-bad">{error.message}</p></>
  }
  return <Work props={props} title={`Sellers in ${shop.name}`}>
    {!one && !quarrel && <div className="work-picks"><PickShop shops={shops} now={shop.key} page="/admin/sellers" more={see ? { see } : {}} link={(key) => link({ shop: key, ...(see ? { see } : {}) })} />
      <Pick label="What to see" list={views.map(([to, name]) => ({ name, to: link(to ? { see: to } : {}), now: to === see }))} /></div>}
    {content}</Work>
}

async function list({ shop, path, link, boss }: Inside) {
  const { settings: s, terms, sellers, invitations } = await sellersOf(shop.key), waiting = sellers.filter((x) => x.state === "waiting").length
  const missing = [!s.open && (boss ? "Open the store to new sellers" : "The platform owner opens the store to new sellers"), s.commission === null && "Say which commission a new seller is offered", !terms && "Publish the terms for sellers"].filter((x) => typeof x === "string")
  return <>
    {s.trial && <p role="note">This is a trial with sellers we know. The terms may be a draft.</p>}
    {waiting > 0 && <p role="status"><b>{waiting === 1 ? "1 application waits" : `${n(waiting)} applications wait`}</b> for {s.checked_by === "platform" && !boss ? "the platform’s check." : "your check."}</p>}
    {!sellers.length ? <p className="work-none">Nobody sells here yet besides you.</p> : <Table columns={[{ name: "Seller" }, { name: "Number", label: true }, { name: "What they sell" }, { name: "Since", label: true }, { name: "State" }]} rows={sellers.map((x) => ({ key: x.id, cells: [
      <a key="n" href={link({ seller: x.id })}>{x.name ?? "No name yet"}</a>, x.number, x.goods ? (x.goods.length > 80 ? `${x.goods.slice(0, 80)}…` : x.goods) : "–", dayOf(x.approvedAt ?? x.sentAt ?? x.createdAt), <Badge key="s" tone={TONE[x.state]}>{STATE[x.state]}</Badge>] }))} />}
    <div className="pair"><Card title="Invite a seller" icon="sellers">{missing.length ? <><p>Before anybody can be invited:</p><ul>{missing.map((x) => <li key={x}>{x}</li>)}</ul><p><a href={link({ see: "terms" })}>Terms and settings</a></p></>
      : <><p>The seller opens your link, signs in, says who they are and agrees to the terms. You then check it. Nobody sells before you approve.</p><Invite path={`${path}/invite`} what="the seller" label="Make a link" /></>}{joiningOn() && <p className="soft"><a href={`/admin/joining?shop=${encodeURIComponent(shop.key)}`}>Businesses that asked to sell here</a></p>}</Card>
      {invitations.length > 0 && <Card title="Invitations nobody has used yet"><ul className="plain">{invitations.map((i) => <li key={i.id}>{i.note ?? "Without a note"} <span className="soft">by {i.by_name}, until {dayOf(i.expires_at)}</span> <Button path={`${path}/withdraw`} body={{ invitation: i.id }} label="Withdraw" /></li>)}</ul></Card>}</div>
  </>
}

async function settings({ shop, path, boss }: Inside) {
  const { settings: { platform_inbox, ...s }, terms } = await sellersOf(shop.key), who = (x: string) => (x === "store" ? "This store. The platform can overrule it" : "Only the platform")
  return <><div className="pair">
    <Card title="What new sellers are offered" icon="money"><p>Each seller agrees to these figures when they apply, and keeps them. A change here is only for those who come later. The days count only in a store that pays its sellers out later. Where Paystack divides each payment, sellers get their share at once.</p><OfferForm path={`${path}/settings`} now={s} /></Card>
    <Card title="Who decides" icon="staff">{boss ? <PlatformForm path={`${path}/settings`} now={s} /> : <><Facts list={[["New sellers", s.open ? "Can be invited" : "Not now"], ["Who checks them", who(s.checked_by)], ["Who judges disputes", who(s.judged_by)], ["Emails to sellers", s.emails ? "About orders, returns and payouts" : "Off"]]} /><p className="soft">Only the platform owner changes this.</p></>}</Card>
    <Card title="Emails about what waits" icon="staff"><p>At most one a day, and only while a dispute, an application or a text waits. It says how many, and names nobody.</p><InboxForm path={`${path}/settings`} which="store_inbox" now={s.store_inbox} name="For this store’s staff" />{boss && <InboxForm path={`${path}/settings`} which="platform_inbox" now={platform_inbox} name="For the platform, about what only it decides" />}</Card></div>
    <Card title="Terms for sellers" icon="pages">
      {terms ? <><Facts list={[["Public now", `Version ${terms.version}, since ${dayOf(terms.published_at)}`], ["Checked by a lawyer", terms.lawyer ? "Yes, as staff said when they published it" : <Badge key="b" tone="bad">No: this is a draft</Badge>], ["Present sellers agree by", dayOf(terms.due_at)]]} />
        <details><summary>Read them</summary><div className="seller-words">{terms.words}</div></details></> : <p>There are none yet. The words below are only a start for a lawyer. <b>Nobody has checked them.</b></p>}
      <details open={!terms}><summary>{terms ? "Publish new terms" : "Publish the first terms"}</summary><TermsForm key={terms?.version ?? 0} path={`${path}/terms`} words={terms?.words ?? DRAFT} trial={s.trial} first={!terms} /></details></Card></>
}

function One({ x: { path, link, boss }, s: { seller: a, settings: s, limits, terms, agreed, people, steps } }: { x: Inside; s: ForStore }) {
  const decide = `${path}/decide`, checks = boss || (s.checked_by === "store" && a.ended_by !== "platform"), over = boss || (a.stopped_by !== "platform" && a.ended_by !== "platform")
  const act = (what: string) => ({ id: a.id, do: what }), here = ["active", "paused", "suspended"].includes(a.state), last = agreed[0]
  return <><Back to={link()}>All sellers</Back>
    <header className="work-head"><h2>{a.name ?? "No name yet"}</h2><Badge tone={TONE[a.state]}>{STATE[a.state]}</Badge></header>
    {a.reason && <p role="note">Said to the seller: “{a.reason}”</p>}
    {a.lapsed && <p role="note">The seller hasn’t agreed to the newest terms in time. The suspension ends by itself when they do.</p>}
    <div className="split split--act"><div className="split__main">
      <Card title="The seller" icon="sellers"><Facts list={[["Number here", a.number], ...DETAILS.map((d): [string, React.ReactNode] => [DETAIL[d], shownOf(d, a)])]} /></Card>
      <Card title="What happened" icon="history"><ul className="told">{steps.map((e, i) => <li key={i}><span><b>{e.who ?? SIDE[e.side]}</b> {e.who && e.side !== "seller" && <span className="soft">({SIDE[e.side]}) </span>}{stepOf(e.side, e.what)}{e.reason && <>: “{e.reason}”</>}</span><time dateTime={e.at}>{timeOf(e.at)}</time></li>)}</ul></Card>
    </div><div className="split__side">
      <Card title="Decide" icon="setup">
        {a.state === "waiting" && (checks ? <><p>Is this who they say they are, and may they sell this? With your approval they can sell at once.</p><Button first path={decide} body={act("approve")} label="Approve" /><WithReason path={decide} body={act("return")} label="Send back" say="What has to change?" /><WithReason path={decide} body={act("refuse")} label="Refuse" say="Why not?" /></> : <p>In this store the platform checks new sellers.</p>)}
        {a.state === "filling" && (checks ? <><p>The seller is still filling this in.</p><WithReason path={decide} body={act("refuse")} label="Refuse" say="Why not?" /></> : <p>The seller is still filling this in.</p>)}
        {a.state === "refused" && (checks ? <WithReason path={decide} body={act("return")} label="Let them try again" say="What has to change?" /> : <p>Only the platform can change this.</p>)}
        {here && !over && <p>The platform suspended this seller. Only the platform can change it.</p>}
        {here && over && <>{a.stopped_by && <Button first path={decide} body={act("resume")} label="End the suspension" />}
          {(!a.stopped_by || (boss && a.stopped_by === "store")) && <WithReason path={decide} body={act("suspend")} label={a.stopped_by ? "Suspend as the platform" : "Suspend"} say="Why?" warn="New sales stop at once. Orders already paid are still delivered or paid back." />}
          <WithReason path={decide} body={act("close")} label="Close for good" say="Why?" warn="This can’t be undone. To sell here again they need a new invitation." /></>}
        {["withdrawn", "closed"].includes(a.state) && <p>This is over. A new invitation begins anew.</p>}</Card>
      <Card title="Agreed" icon="money"><Facts list={[["Commission", percent(a.commission)], ["Payout", a.payout_days !== null && `${a.payout_days} days after delivery`], ["While new", a.new_payout_days !== null && `${a.new_payout_days} days after delivery, for ${a.new_days} days`], ["Terms", last ? `Version ${last.version}, by ${last.name} on ${dayOf(last.at)}` : "Not yet"], ["Newest terms", terms && last?.version !== terms.version ? `Version ${terms.version}, not agreed to yet` : null], ["Approved", a.approved_at && dayOf(a.approved_at)]]} /></Card>
      {here && <Card title="Limits"><p>{limits.isNew ? `New here: at most ${n(limits.offers!)} offers and ${n(limits.orders!)} paid orders not sent yet.` : "None."}</p>
        <span className="people-do">{limits.isNew && <Button path={`${path}/limits`} body={{ id: a.id, limits: "lifted" }} label="Take the limits off" />}{!limits.isNew && <Button path={`${path}/limits`} body={{ id: a.id, limits: "kept" }} label="Set the limits" />}{a.limits && <Button path={`${path}/limits`} body={{ id: a.id, limits: null }} label="As usual" />}</span></Card>}
      <Card title="Who works for them" icon="people"><ul className="plain">{people.map((p) => <li key={p.person}>{p.name ?? "Somebody who hasn’t opened these pages yet"} {p.owner && <span className="soft">Owner</span>}</li>)}</ul></Card>
    </div></div></>
}

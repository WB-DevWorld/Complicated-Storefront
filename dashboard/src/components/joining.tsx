import { notFound } from "next/navigation"
import type { AdminViewServerProps } from "payload"
import { isOwner, may } from "../access"
import { type Asking, type AskingOne, askingForStores, askingOne, askingToSell, joiningOn, sameName } from "../joining"
import { moneyThere, openingOn } from "../opening"
import { shopsWithOrders } from "../orders"
import { NotReached } from "../part"
import { marketsAmong, marketsOf } from "../sellers"
import { SayYes, Takes } from "./joining-actions"
import { Back } from "./orders"
import { Button } from "./request-actions"
import { dayOf, timeOf } from "./when"
import { Badge, Card, Facts, PickShop, Table, type Tone, Work } from "./work"

/** Businesses that ask, on a page of a shop, to sell there or to open a store of their own (docs/architecture/ASKING-TO-JOIN.md). */
const STATE: Record<Asking["state"], [Tone, string]> = { waiting: ["part", "Waits for an answer"], yes: ["on", "Yes"], no: ["bad", "No"] }
const State = ({ of }: { of: Asking["state"] }) => <Badge tone={STATE[of][0]}>{STATE[of][1]}</Badge>
const countryOf = (code: string) => new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code
type Shop = { id: number; key: string; name: string }

export async function JoiningPage(props: AdminViewServerProps) {
  if (!joiningOn()) notFound()
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req, asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? "")
  // Whoever only judges disputes there answers nobody here, and sees no addresses.
  const owner = isOwner(user), shops: Shop[] = owner ? await shopsWithOrders(payload, user) : (await marketsOf(payload, user)).filter((s) => may(user, s.id, "sellers.manage")), shop = shops.find((s) => s.key === asked("shop")) ?? shops[0], id = Number(asked("request"))
  if (!shop) return <Work props={props} title="Asking to join"><p>In none of the shops you look after do other businesses sell, or they can't be reached right now.</p></Work>
  const link = (key: string, request?: number) => `/admin/joining?${new URLSearchParams({ shop: key, ...(request ? { request: String(request) } : {}) })}`, one = Number.isSafeInteger(id) && id > 0
  let content: React.ReactNode
  try { content = one ? <One shop={shop} r={await askingOne(req, shop.id, id)} back={link(shop.key)} same={await sames(id)} /> : await lists() } catch (error) {
    if (!(error instanceof NotReached) && !(error instanceof Error && "isPublic" in error && error.isPublic)) throw error
    content = <>{one && <Back to={link(shop.key)}>All requests</Back>}<p role="alert" className="desk-bad">{error.message}</p></>
  }
  return <Work props={props} title={one ? "A business asks to join" : `Asking to join ${shop.name}`}>{!one && <div className="work-picks"><PickShop shops={shops} now={shop.key} page="/admin/joining" link={(key) => link(key)} /></div>}{content}</Work>

  async function lists() {
    const [{ takes, requests }, stores, market] = await Promise.all([askingToSell(shop!.key), owner ? askingForStores() : [], owner ? marketsAmong([shop!.key]).then((x) => x.length > 0) : true])
    const table = (list: Asking[], many: boolean) => <Table columns={[{ name: "Business" }, { name: "Country", label: true }, ...(many ? [{ name: "Asked in", label: true }] : []), { name: "Came in", label: true }, { name: "State" }]} rows={list.map((r) => ({ key: String(r.id), cells: [<a key="b" href={link(r.shop, r.id)}>{r.business}</a>, countryOf(r.country), ...(many ? [shops.find((s) => s.key === r.shop)?.name ?? r.shop] : []), dayOf(r.at), <State key="s" of={r.state} />] }))} />
    return <>
      <Card title={`Who wants to sell in ${shop!.name}`} icon="sellers">{requests.length ? table(requests, false) : <p className="work-none">{takes.sell ? "Nobody has asked yet." : "The page for it isn’t switched on in this shop."}</p>}</Card>
      {owner && (openingOn() || stores.length > 0) && <Card title="Who wants a store of their own, from every shop" icon="shops">{stores.length ? table(stores, true) : <p className="work-none">Nobody has asked yet.</p>}</Card>}
      {owner && <Card title={`The page in ${shop!.name}`} icon="setup"><p>With one of these on, the shop has a page at <code>/sell-with-us</code> where anybody can ask. Nothing in the shop leads there by itself: put it into a menu under Menus, or send people its address. It takes about a minute until a change shows.</p>
        <Takes key={shop!.key} path={`/shops/${shop!.id}/joining/takes`} now={takes} sell={market ? undefined : "This shop has one seller, so it can’t be on here."} store={openingOn() ? undefined : "Companies can’t open shops here yet, so nobody would see it."} /></Card>}
      <p className="soft">A request is deleted by itself 90 days after it came in, or 30 days after the answer.</p>
    </>
  }
  /** Only for a request that a company could still come from. */
  async function sames(id: number) { if (!owner) return []; const r = (await askingForStores()).find((x) => x.id === id && x.shop === shop!.key); return r && r.state !== "yes" ? sameName(payload, r.business) : [] }
}

function One({ shop, r, back, same }: { shop: Shop; r: AskingOne; back: string; same: Awaited<ReturnType<typeof sameName>> }) {
  const path = `/shops/${shop.id}/joining`, own = r.kind === "store", paid = !own || r.state === "yes" || same.length > 0 || moneyThere(r.country) !== null
  return <><Back to={back}>All requests</Back>
    <header className="work-head"><h2>{r.business}</h2><State of={r.state} /></header>
    <div className="split split--act"><div className="split__main">
      <Card title={own ? "Wants a store of its own" : `Wants to sell in ${shop.name}`} icon={own ? "shops" : "sellers"}><Facts list={[["Business", r.business], ["Country", countryOf(r.country)], ["Email", r.email], ["What it sells", r.sells], ["Reads", new Intl.DisplayNames(["en"], { type: "language" }).of(r.lang)], ["Asked in", shop.name], ["Came in", timeOf(r.at)], ["Answered", r.answeredAt && timeOf(r.answeredAt)]]} /></Card>
    </div><div className="split__side"><Card title="Answer" icon="setup">
      {r.state !== "yes" ? <><p><b>Nobody has checked any of this.</b> Anybody can type the name of any business and any email address. Find the business’s phone number or website yourself, not in this request, and ask there whether they wrote.</p>
        <p>{own ? "With your yes this company may open shops by itself and take money there. It then appears under Brands, where you can stop it at any time." : "Your yes only invites them. They then sign in, say who they are and agree to the terms, and nobody sells before that is checked and approved."}</p>
        {paid ? <SayYes path={`${path}/yes`} id={r.id} email={r.email} label="Yes, make a link" same={same.map((b) => ({ id: b.id, words: `${b.name}, ${b.status}${b.country ? `, ${countryOf(b.country)}` : ""}` }))} /> : <p role="note">Not in {countryOf(r.country)} yet: nobody can be paid there, so a shop could never sell. You can leave the request, and answer when that has changed.</p>}
        {r.state === "waiting" && <Button path={`${path}/no`} body={{ id: r.id }} label="No" ask="Say no? Nothing is emailed: write to them yourself if you want them to know." />}</>
        : <><p>Somebody said yes and got a link. Is it lost, or older than seven days?</p><SayYes path={`${path}/yes`} id={r.id} email={r.email} label="Make a new link" again /><p className="soft">{own ? "The old one stops working then." : <>The old one still works until its seven days are over. Withdraw it under <a href={`/admin/sellers?shop=${shop.key}`}>Sellers</a>.</>}</p></>}
      <p className="soft">If this dashboard lets in only people who were approved at AccessLobby, approve them there too, or the link ends at a closed door.</p>
      <Button path={`${path}/remove`} body={{ id: r.id }} label="Delete" ask="Delete this request? Nobody can bring it back." to={back} />
    </Card></div></div></>
}

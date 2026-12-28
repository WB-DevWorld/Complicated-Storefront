import { headers } from "next/headers"
import { notFound } from "next/navigation"
import config from "@payload-config"
import { APIError, getPayload } from "payload"
import { Button } from "../../../../components/request-actions"
import { Disputes, MyDispute, MyRatings } from "../../../../components/seller-disputes"
import { DETAIL, percent, shownOf, SIDE, STATE, stepOf, TONE } from "../../../../components/seller-words"
import { Agree, DetailsForm, SendIt } from "../../../../components/selling-actions"
import { dayOf, timeOf } from "../../../../components/when"
import { Badge, Facts, n } from "../../../../components/work"
import { countries } from "countries-list"
import { businessesOn, personNow } from "../../../../businesses"
import { DETAILS, type ForSeller, myDispute, myDisputes, myPlace, myRatings, type Selling, sellerNow, sellersOn } from "../../../../sellers"
import { moneyOn } from "../../../../money"
import { accountsOn, type Receives, receivesAt } from "../../../../receiving"
import { goodsOn } from "../../../../goods"
import { soldOn } from "../../../../sold"
import { SellingOffers } from "../../../../components/selling-offers"
import { SellingWays } from "../../../../components/selling-ways"
import { mayWrite, seesOffers } from "../../../../selling-offers"
import { seesWays } from "../../../../selling-ways"
import { Box, reached, SignIn } from "../place"

const LANDS = Object.entries(countries).map(([code, c]): [string, string] => [code, c.name]).sort((a, b) => a[1].localeCompare(b[1]))
/** After the approval. Other parts of selling, such as offers, orders and money, add their page here. */
const TABS = [["", "How it stands", "seller.see"], ["offers", "Offers", "offers.see"], ["delivery", "Delivery", "offers.see"], ["disputes", "Disputes", "seller.disputes"], ["ratings", "Ratings", "seller.see"], ["details", "Your details", "seller.see"], ["terms", "Terms", "seller.see"]] as const
/** Those that stay after the end, because orders are still to be settled. */
const LAST = ["", "disputes", "ratings"]

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params, asked = await searchParams, see = String(asked.see ?? ""), quarrel = String(asked.dispute ?? "")
  if (!await sellersOn() || !/^app_[0-9a-f-]{36}$/.test(id)) notFound()
  const asks = await headers(), now = await sellerNow(asks), person = now.person
  if (!person) return <SignIn state={now.state} to={`/selling/${id}`} />
  return reached(async () => {
    // Somebody else's looks the same as one that doesn't exist.
    const x = await myPlace(person, id).catch((error: unknown) => { if (error instanceof APIError && error.status === 404) notFound(); throw error }), { seller: a, store } = x
    const here = ["active", "paused", "suspended"].includes(a.state), sees = x.may.includes("seller.see"), shown = TABS.filter(([t, , right]) => a.place && (t === "offers" ? seesOffers(x) : t === "delivery" ? seesWays(x) : x.may.includes(right)) && (here || LAST.includes(t))), tab = shown.find(([t]) => t === see)?.[0] ?? shown[0]?.[0] ?? ""
    // Whoever decides about the people here does it on the page that every business has, also after the end.
    const people = a.place && x.may.includes("seller.people") && businessesOn() && <a href={`/business/${a.place}`}>People</a>
    // What is owed stays owed, so this one stays after the end too.
    const money = a.place && x.may.includes("money.see") && moneyOn() && <a href={`/business/${a.place}/money`}>Money</a>
    const seesAccount = Boolean(a.place) && x.may.includes("account.see") && accountsOn(), account = seesAccount && <a href={`/business/${a.place}/account`}>Where your money goes</a>
    // Without this answer the rest of the page still stands. Nothing is said then, rather than something wrong.
    const receives = seesAccount && here && tab === "" ? await personNow(asks).then((s) => s.person && receivesAt(s.person, a.place!)).catch(() => null) : null
    const sells = here && x.may.includes("reports.see") && goodsOn() && businessesOn() && <a href={`/business/${a.place}/sells`}>What sells</a>
    const orders = a.place && x.may.includes("orders.see") && soldOn() && <a href={`/business/${a.place}/orders`}>Orders</a>
    return <>
      <div className="head"><h1>{a.name ?? "Your application"}</h1><Badge tone={TONE[a.state]}>{STATE[a.state]}</Badge></div>
      <p className="soft">In {store.name}</p>
      {(shown.length > 0 || sells || people || money || account || orders) && <nav className="tabs" aria-label="Your place">{shown.map(([t, name]) => <a key={t} href={t ? `?see=${t}` : `/selling/${id}`} aria-current={t === tab ? "page" : undefined}>{name}</a>)}{orders}{sells}{money}{account}{people}</nav>}
      {tab === "offers" ? <SellingOffers payload={await getPayload({ config })} offer={String(asked.offer ?? "")} desk={{ api: `/selling/${id}`, list: `/selling/${id}?see=offers&`, place: a.place!, store, writes: mayWrite(x) }} />
        : tab === "delivery" ? await SellingWays({ payload: await getPayload({ config }), x })
        : tab === "disputes" ? await quarrels(x, person, quarrel) : tab === "ratings" ? <MyRatings id={id} r={await myRatings(person, id)} replies={x.may.includes("seller.disputes")} />
        : !sees ? <Box title="Your part here"><p>The owner lets you do some things for this seller. How it stands and its details aren’t among them.</p><p><a href={businessesOn() ? "/business" : "/selling"}>What you may do</a></p></Box> : here ? <Here x={x} tab={tab} receives={receives} /> : a.state === "filling" ? <Filling x={x} /> : <Over x={x} />}
    </>
  })
}

const agreedNow = ({ terms, agreed }: ForSeller) => terms !== null && agreed[0]?.terms === terms.id
const TheTerms = ({ x: { terms } }: { x: ForSeller }) => terms && <>{!terms.lawyer && <p className="desk-bad"><b>This is a draft.</b> No lawyer has checked it. It is only for a trial with sellers the store knows.</p>}
  <div className="words" tabIndex={0} role="region" aria-label="The terms">{terms.words}</div><p className="soft">Version {terms.version}, public since {dayOf(terms.published_at)}</p></>
/** `later`: the store pays its sellers out. Otherwise Paystack gives each its share. */
const Money = ({ later, commission, payout_days: days, new_payout_days: first, new_days: long }: { later: boolean; commission: number | null; payout_days: number | null; new_payout_days: number | null; new_days: number | null }) => <Facts list={[["The store keeps", `${percent(commission)} of each sale`], ["You are paid", later ? `${days} days after delivery` : "Your share of each payment, as soon as Paystack pays it out. What goes back to a customer is kept from your next sales"], ["While you are new", later && long ? `${first} days after delivery, for the first ${long} days` : null]]} />
const What = ({ x: { seller: a } }: { x: ForSeller }) => <Facts list={DETAILS.map((d) => [d === "goods" ? "What you sell" : DETAIL[d], shownOf(d, a)])} />
const Leave = ({ id, label, ask }: { id: string; label: string; ask: string }) => <Button path="/selling/act" body={{ id, do: "leave" }} label={label} ask={ask} />

function Filling({ x }: { x: ForSeller }) {
  const { seller: a, store, offer } = x
  return <>
    {a.reason && <Box title={`${store.name} sent it back`} tone="part"><p>“{a.reason}”</p><p>Change it below and send it again.</p></Box>}
    <Box title="1. Who you are and what you sell"><p className="soft">The store’s staff read this to check you. Customers see only the name at the top.</p><DetailsForm id={a.id} now={a} countries={LANDS} /></Box>
    <Box title="2. The terms" done={agreedNow(x)}><TheTerms x={x} />{agreedNow(x) ? <p>You have agreed to these terms.</p> : x.terms ? <Agree id={a.id} terms={x.terms} /> : <p>The store hasn’t published any yet.</p>}</Box>
    <Box title="3. Your money, and sending it"><Money {...offer} later={x.later} /><p>With sending you agree to these figures. The store then checks you, and you read the answer here.</p><SendIt id={a.id} offer={offer} /></Box>
    <Box title="Not for you?"><Leave id={a.id} label="Withdraw the application" ask="Withdraw it? To begin again you need a new invitation." /></Box></>
}
function Over({ x }: { x: ForSeller }) {
  const { seller: a, store } = x
  if (a.state === "waiting") return <><Box title="The store is checking" tone="part"><p>You sent this on {dayOf(a.sent_at!)}. There is nothing to do now: come back here for the answer.</p></Box>
    <Box title="What you sent"><What x={x} /><Money {...a} later={x.later} /><Leave id={a.id} label="Withdraw the application" ask="Withdraw it? To begin again you need a new invitation." /></Box></>
  return <><Box title={a.state === "refused" ? `${store.name} said no` : a.state === "withdrawn" ? "You withdrew it" : a.ended_by === "seller" ? "You left this store" : "Your place is closed"}>
    {a.reason && <p>“{a.reason}”</p>}{a.state === "closed" && <p>Orders already paid are still delivered or paid back.</p>}<p>To sell here you need a new invitation from {store.name}.</p></Box><History x={x} /></>
}
const History = ({ x: { steps } }: { x: ForSeller }) => <Box title="What happened"><ul className="plain">{steps.slice(0, 30).map((s, i) => <li key={i}><span><b>{s.who ?? SIDE[s.side]}</b> {stepOf(s.side, s.what)}{s.reason && <>: “{s.reason}”</>}</span><time className="soft" dateTime={s.at}>{timeOf(s.at)} UTC</time></li>)}</ul></Box>

async function quarrels({ seller: { id }, may }: ForSeller, person: Selling, one: string) {
  if (!/^dsp_[0-9a-f-]{36}$/.test(one)) return <Box title="Disputes"><p className="soft">A customer who isn’t content can open one. Answer in time: afterwards it is decided without your words.</p><Disputes list={await myDisputes(person, id)} link={(d) => `?see=disputes&dispute=${d}`} /></Box>
  const d = await myDispute(person, id, one).catch((error: unknown) => { if (error instanceof APIError && error.status === 404) notFound(); throw error })
  return <MyDispute id={id} d={d} pays={may.includes("orders.refund")} />
}
function Here({ x, tab, receives }: { x: ForSeller; tab: string; receives: Receives | null }) {
  const { seller: a, store, terms, agreed, limits, owner } = x, closes = x.may.includes("seller.close"), due = terms && !agreedNow(x)
  if (tab === "details") return <><Box title="Your details"><What x={x} /><p className="soft">{store.name} has checked your name, company, numbers and country. Ask the store to change those.</p></Box>{x.may.includes("seller.profile") && <Box title="Change the rest"><DetailsForm id={a.id} now={a} countries={LANDS} checked /></Box>}</>
  if (tab === "terms") return <><Box title={due ? "New terms" : "The terms"} tone={due ? "part" : undefined}><TheTerms x={x} />{due && (owner ? <Agree id={a.id} terms={terms} /> : <p>An owner has to agree to them.</p>)}</Box>
    <Box title="Your money"><Money {...a} later={x.later} /></Box><Box title="Agreed so far"><ul className="plain">{agreed.map((g) => <li key={g.terms}>Version {g.version} <span className="soft">by {g.name} on {dayOf(g.at)}</span></li>)}</ul></Box></>
  return <>
    {a.stopped_by && <Box title={a.stopped_by === "platform" ? "The platform suspended you" : `${store.name} suspended you`} tone="bad">{a.reason && <p>“{a.reason}”</p>}<p>Nothing new of yours is sold. Orders already paid still have to be delivered or paid back. Talk to the store about it.</p></Box>}
    {a.lapsed && <Box title="Suspended until you agree to the new terms" tone="bad"><p>Nothing new of yours is sold until then.</p><p><a className="btn" href="?see=terms">Read the new terms</a></p></Box>}
    {due && !a.lapsed && <Box title={`New terms: agree by ${dayOf(terms.due_at)}`} tone="part"><p>After that day your place is suspended until you agree.</p><p><a className="btn" href="?see=terms">Read the new terms</a></p></Box>}
    {receives && !receives.now && <Box title="Next: say where your money goes" tone="part"><p>Nobody can pay for your goods until you do.</p><p><a className="btn" href={`/business/${a.place}/account`}>Say where your money goes</a></p></Box>}
    {receives?.now && receives.now.status !== "usable" && <Box title={receives.now.status === "look" ? "The platform looks at your account" : "Your account was stopped"} tone="part"><p>Nobody can pay for your goods until {receives.now.status === "look" ? "that is done" : "you choose another"}.</p><p><a className="btn" href={`/business/${a.place}/account`}>See your account</a></p></Box>}
    {a.state === "active" && <Box title="You can sell here"><p>{store.name} approved you on {dayOf(a.approved_at!)}.</p>{limits.isNew && <p>While you are new you can have at most {n(limits.offers!)} offers and {n(limits.orders!)} paid orders that you haven’t sent yet.</p>}</Box>}
    {a.state === "paused" && <Box title="Paused" tone="part"><p>Customers can’t buy from you now. Orders already paid still have to be delivered.</p>{closes && <Button first path="/selling/act" body={{ id: a.id, do: "resume" }} label="Sell again" />}</Box>}
    {closes && <Box title="Stopping">{a.state === "active" && <><p>Pause for a holiday or when you have no stock. You can come back at any time.</p><Button path="/selling/act" body={{ id: a.id, do: "pause" }} label="Pause" /></>}
      {a.stopped_by ? <p>While you are suspended, only the store can close your place.</p> : <><p>Leaving closes your place for good. Orders already paid still have to be delivered or paid back.</p><Leave id={a.id} label="Leave this store" ask={`Leave ${store.name} for good? To sell here again you need a new invitation.`} /></>}</Box>}
    <History x={x} /></>
}

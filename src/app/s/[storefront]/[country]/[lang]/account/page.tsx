import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Area, dayOf, OrderCard } from "@/auth/area"
import { glanceOf, hasCustomers, strangerTo } from "@/auth/customer"
import type { Person } from "@/auth/kit/index.mjs"
import { Business, CantCheck, EarlierOrders, Stranger } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { tradeForm } from "@/auth/trade-request"
import { Icon, Notice } from "@/components"
import { Products } from "@/components/catalogue/product-card"
import { WithEmail } from "@/components/email"
import { forSale } from "@/lib/catalogue"
import { signInOf } from "@/lib/door"
import { market, NoAnswer, type PastOrder, Refused } from "@/lib/medusa"
import { one, type Params, type place, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.yourAccount, robots: { index: false } }
}
/** When Medusa doesn't answer, the page still opens, and says what is missing. */
const unlessAway = async <T,>(work: Promise<T>) => work.catch((error) => { if (error instanceof NoAnswer || error instanceof Refused) return undefined; throw error })
const LATEST = 3, AGAIN = 4

export default async function Account({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, country, lang, t, path } = w
  const auth = signInOf(shop)
  if (!auth) notFound()
  const s = await signedIn(w, `${path}/account`)
  if (s.state !== "active") return <CantCheck w={w} path={`${path}/account`} />
  const { person, organization } = s, asked = await searchParams
  const signOut = <form className="panel row" method="post" action={`${shop.publicPath}/account/sign-out`}>
    <button className="quiet">{t.signOutHere}</button><button className="plain" name="everywhere" value="1">{t.signOutAll}</button>
    <span className="soft">{t.signOutNote}</span>
  </form>
  const stranger = await unlessAway(strangerTo(shop, person))
  if (stranger) return <>
    <h1>{t.yourAccount}</h1>
    {one(asked.left) && <p className="notice" role="status">{t.leftDone}</p>}
    <Notice t={t} code={one(asked.error)} />
    <Stranger w={w} why={stranger} person={person} />
    {signOut}
  </>
  const own = hasCustomers(shop), known = own ? await unlessAway(glanceOf(shop, person, LATEST)) : undefined
  const [latest, ...earlier] = known?.orders ?? [], near = known?.addresses.filter((a) => a.country_code === country) ?? []
  return <Area w={w} title={t.yourAccount} at="">
    <Notice t={t} code={one(asked.error)} />
    <section className="me-who"><span aria-hidden>{lettersOf(person)}</span><p>{t.hello}{person.name && <> <strong>{person.name}</strong></>}{person.email && <span className="soft">{t.signedInAs} <WithEmail>{person.email}</WithEmail></span>}</p></section>
    {own && <section className="me-latest" aria-labelledby="latest">
      <header><h2 id="latest">{!known || !latest ? t.yourOrders : earlier.length ? t.latestOrders : t.latestOrder}</h2>{latest && <Link href={`${path}/account/orders`} prefetch={false}>{t.backToOrders}</Link>}</header>
      {!known ? <p className="panel">{t.ordersAway}</p>
        : latest ? <><OrderCard w={w} o={latest} steps Heading="h3" />{earlier.map((o) => <OrderCard key={o.id} w={w} o={o} Heading="h3" />)}</>
        : <div className="panel me-none"><Icon name="bulk" /><h3>{t.noOrders}</h3><p>{t.ordersNext}</p><p><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p></div>}
    </section>}
    {known && latest && await Again({ w, orders: known.orders })}
    <div className="me-cards">
      {own && <section className="panel"><h2><Icon name="place" />{t.yourAddresses}</h2>
        {near[0] ? <address>{near[0].first_name} {near[0].last_name}<br />{near[0].address_1}<br />{near[0].city}{near[0].province && `, ${near[0].province}`}</address> : <p>{t.pointAddresses}</p>}
        <p><Link href={`${path}/account/addresses`} prefetch={false}>{near.length ? `${t.addressesAll} (${near.length})` : t.addAddress}</Link></p></section>}
      <section className="panel"><h2><Icon name="quality" />{t.safety}</h2><p>{t.safetyBody}</p>
        <ul><li><a href={`${auth.website}/identity#account-settings`}>{t.detailsAt}</a></li><li><a href={`${auth.website}/security`}>{t.safetyGo}</a></li></ul></section>
      {tradeForm(w) && <section className="panel"><h2><Icon name="payment" />{t.trade}</h2><p>{t.tradeWhy}</p><p><Link href={`${path}/account/trade`} prefetch={false}>{t.tradeGo}</Link></p></section>}
      {organization && <Business w={w} organization={organization} />}
      <EarlierOrders w={w} />
    </div>
    {shop.access && own && <details className="panel"><summary>{t.leaveTitle}<Icon name="next" /></summary>
      {known?.place && <p>{t.hereSince} <strong>{dayOf(known.place.joined, lang, "long")}</strong>. {known.place.how === "shared" && t.hereShared}</p>}
      <p>{t.leaveBody}</p><form method="post" action={`${path}/account/leave`}><button className="plain">{t.leaveGo}</button></form>
    </details>}
    {signOut}
  </Area>
}
/** Up to two letters to stand for a picture nobody gave us. */
const lettersOf = ({ name, email }: Person) => { const words = (name || email || "").split(/\s+/).filter(Boolean); return [words[0], words.length > 1 ? words.at(-1) : ""].map((x) => [...(x ?? "")][0] ?? "").join("").toUpperCase() }

/** What was in the latest orders and can be bought now. Never a reason to lose the page. */
async function Again({ w, orders }: { w: ReturnType<typeof place>; orders: PastOrder[] }) {
  const { shop, country, t } = w
  if (!shop.buyAgain || shop.closed) return null
  const [m, rates] = await Promise.all([unlessAway(market(shop, country)), ratesFor(shop)])
  const list = m ? await unlessAway(forSale(shop, m.region, [...new Set(orders.flatMap((o) => o.items.map((i) => i.product_id)).filter(Boolean))].slice(0, 20), AGAIN)) : undefined
  return list?.length ? <section className="me-again" aria-labelledby="bought"><h2 id="bought">{t.boughtBefore}</h2><Products list={list} rail w={w} currency={m!.region.currency_code} rates={rates} /></section> : null
}

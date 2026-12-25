import { WithEmail } from "@/components/email"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { hasCustomers, strangerTo } from "@/auth/customer"
import { Business, CantCheck, EarlierOrders, Stranger } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { tradeForm } from "@/auth/trade-request"
import { Notice } from "@/components"
import { NoAnswer, Refused } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.yourAccount, robots: { index: false } }
}
export default async function Account({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, t, path } = w
  if (!shop.signIn) notFound()
  const s = await signedIn(w, `${path}/account`)
  if (s.state !== "active") return <CantCheck w={w} path={`${path}/account`} />
  const { person, organization } = s, asked = await searchParams
  const signOut = <form className="panel row" method="post" action={`${shop.publicPath}/account/sign-out`}>
    <button>{t.signOutHere}</button><button className="plain" name="everywhere" value="1">{t.signOutAll}</button>
    <span className="soft">{t.signOutNote}</span>
  </form>
  // When Medusa doesn't answer, the page still opens: it holds nothing of the shop's own.
  const stranger = await strangerTo(shop, person).catch((error) => { if (error instanceof NoAnswer || error instanceof Refused) return null; throw error })
  if (stranger) return <>
    <h1>{t.yourAccount}</h1>
    {one(asked.left) && <p className="notice" role="status">{t.leftDone}</p>}
    <Notice t={t} code={one(asked.error)} />
    <Stranger w={w} why={stranger} person={person} />
    {signOut}
  </>
  return <>
    <h1>{t.yourAccount}</h1>
    <Notice t={t} code={one(asked.error)} />
    <section className="panel">
      <p>{t.hello}{person.name && <> <strong>{person.name}</strong></>}{person.email && <><br /><span className="soft"><WithEmail>{person.email}</WithEmail></span></>}</p>
      {hasCustomers(shop) && <p className="row"><Link className="button" href={`${path}/account/orders`} prefetch={false}>{t.yourOrders}</Link><Link href={`${path}/account/addresses`} prefetch={false}>{t.yourAddresses}</Link></p>}
      <p><a href={`${shop.signIn.website}/identity#account-settings`}>{t.detailsAt}</a><br /><span className="soft">{t.detailsWhere}</span></p>
    </section>
    <EarlierOrders w={w} />
    {tradeForm(w) && <section className="panel"><h2>{t.trade}</h2><p>{t.tradeWhy}</p><p><Link href={`${path}/account/trade`} prefetch={false}>{t.tradeGo}</Link></p></section>}
    {organization && <Business w={w} organization={organization} />}
    {shop.access && hasCustomers(shop) && <details className="panel"><summary>{t.leaveTitle}</summary>
      <p>{t.leaveBody}</p><form method="post" action={`${path}/account/leave`}><button className="plain">{t.leaveGo}</button></form>
    </details>}
    {signOut}
  </>
}

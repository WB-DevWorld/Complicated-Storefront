import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { hasCustomers } from "@/auth/customer"
import { Business, CantCheck, EarlierOrders } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { type Params, where } from "@/lib/page"

export const metadata: Metadata = { robots: { index: false } }
export default async function Account({ params }: { params: Params }) {
  const w = await where(params)
  const { shop, t, path } = w
  if (!shop.signIn) notFound()
  const s = await signedIn(w, `${path}/account`)
  if (s.state !== "active") return <CantCheck w={w} path={`${path}/account`} />
  const { person, organization } = s
  return <>
    <h1>{t.yourAccount}</h1>
    <section className="panel">
      <p>{t.hello}{person.name && <> <strong>{person.name}</strong></>}{person.email && <><br /><span className="soft">{person.email}</span></>}</p>
      {hasCustomers(shop) && <p className="row"><Link className="button" href={`${path}/account/orders`} prefetch={false}>{t.yourOrders}</Link><Link href={`${path}/account/addresses`} prefetch={false}>{t.yourAddresses}</Link></p>}
      <p><a href={`${shop.signIn.website}/identity#account-settings`}>{t.detailsAt}</a><br /><span className="soft">{t.detailsWhere}</span></p>
    </section>
    <EarlierOrders w={w} />
    {organization && <Business w={w} organization={organization} />}
    <form className="panel row" method="post" action={`${shop.publicPath}/account/sign-out`}>
      <button>{t.signOutHere}</button><button className="plain" name="everywhere" value="1">{t.signOutAll}</button>
      <span className="soft">{t.signOutNote}</span>
    </form>
  </>
}

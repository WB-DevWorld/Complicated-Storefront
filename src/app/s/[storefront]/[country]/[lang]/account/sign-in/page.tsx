import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { hasCustomers } from "@/auth/customer"
import { EarlierOrders, Points, word } from "@/auth/parts"
import { returnPath } from "@/auth/place"
import { signInPath } from "@/auth/session"
import { tradeForm } from "@/auth/trade-request"
import { one, type Params, type Search, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.signIn, robots: { index: false } }
}
/** Nobody is sent on from here by itself, so a sign-in that keeps failing can't go round in a circle. */
export default async function SignIn({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, t, path } = w
  if (!shop.signIn) notFound()
  const s = await searchParams
  const to = returnPath(shop, one(s.returnTo) ?? null)?.path ?? `${path}/account`
  const problem = word(t, "p", one(s.problem))
  return <>
    <h1>{t.signIn}</h1>
    <div className="me-door">
      <section className="panel" aria-label={t.signIn}>
        {problem && <p className="notice" role="alert">{problem}</p>}
        {one(s.done) && <p role="status"><strong>{t.signedOutDone}</strong></p>}
        <p>{t.signInWhy}</p>
        <a className="button" href={signInPath(w, to)}>{t.signInWith}</a>
        <p className="me-or"><span>{t.newHere}</span></p>
        <a className="button quiet" href={signInPath(w, to, true)}>{t.createAccount}</a>
        {shop.earlierShop && <p className="soft">{t.earlierNotice}</p>}
        <p>{t.forgot} <a href={`${shop.signIn.website}/recovery`}>{t.forgotGo}</a></p>
        {/* Asked to prove who they are, AccessLobby refuses another person than the one it knows in this browser. */}
        {shop.access && !shop.access.sharedSignIn && <p className="soft">{t.otherPerson} <a href={shop.signIn.website}>{t.otherPersonGo}</a></p>}
        <p><Link href={path}>{t.keepShopping}</Link></p>
      </section>
      <section className="me-why"><h2>{t.signInPoints}</h2><Points icon="quality" of={[...(hasCustomers(shop) ? [t.pointOrders, t.pointAddresses] : []), ...(hasCustomers(shop) && shop.buyAgain ? [t.pointAgain] : []), ...(tradeForm(w) ? [t.pointTrade] : []), t.pointShops]} /></section>
    </div>
    <EarlierOrders w={w} />
  </>
}

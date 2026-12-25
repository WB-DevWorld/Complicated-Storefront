import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { EarlierOrders, word } from "@/auth/parts"
import { returnPath } from "@/auth/place"
import { signInPath } from "@/auth/session"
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
  return <><div className="panel">
    <h1>{t.signIn}</h1>
    {problem && <p className="notice" role="alert">{problem}</p>}
    {one(s.done) && <p role="status">{t.signedOutDone}</p>}
    <p>{t.signInWhy}</p>
    {shop.earlierShop && <p><strong>{t.earlierNotice}</strong></p>}
    <p className="row"><a className="button" href={signInPath(w, to)}>{t.signInWith}</a><a href={signInPath(w, to, true)}>{t.createAccount}</a></p>
    {/* Asked to prove who they are, AccessLobby refuses another person than the one it knows in this browser. */}
    {shop.access && !shop.access.sharedSignIn && <p className="soft">{t.otherPerson} <a href={shop.signIn.website}>{t.otherPersonGo}</a></p>}
    <p><Link href={path}>{t.keepShopping}</Link></p>
  </div>
  <EarlierOrders w={w} /></>
}

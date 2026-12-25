import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { buyerOf } from "@/auth/bought"
import { hasCustomers } from "@/auth/customer"
import { signInPath } from "@/auth/session"
import { Notice } from "@/components"
import { market, product } from "@/lib/medusa"
import { one, type Search, where } from "@/lib/page"
import { askReviews, mayWrite } from "@/lib/reviews"
import { NAME, type Own, WORDS } from "@/settings/reviews"
import { productWords } from "@/seo/words"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await where(params)).t.writeReview, robots: { index: false, follow: false } }
}

/** Where somebody who bought a product writes, changes or deletes their review of it. It is personal, so nothing keeps it. */
export default async function WriteReview({ params, searchParams }: Props) {
  const w = await where(params), { shop, country, lang, t, path } = w
  const handle = decodeURIComponent((await params).handle)
  const m = mayWrite(shop) ? await market(shop, country) : null, p = m && (await product(shop, m.region.id, handle))
  if (!p) notFound()
  const s = await searchParams, home = `${path}/products/${encodeURIComponent(handle)}`, here = `${home}/review`
  const buyer = await buyerOf(w, p.id)
  let own: Own | null = null, down = buyer.state === "unknown"
  if (buyer.state === "may") try { own = await askReviews({ do: "find", shop: shop.id, product: p.id, by: buyer.by, proof: buyer.proof }) } catch { down = true }
  const signIn = hasCustomers(shop) && !(buyer.state === "none" && buyer.signedIn)
  return <>
    <p><a href={home}>{t.backToProduct}</a></p>
    <h1>{own ? t.yourReview : t.writeReview}</h1><p>{productWords(p, country, lang).title}</p>
    <Notice t={t} code={one(s.error)} />
    {down ? <p className="panel" role="alert">{t.reviewCantCheck}</p>
      : buyer.state === "early" ? <p className="panel">{t.reviewEarly} {buyer.from.toLocaleDateString(lang, { dateStyle: "long", timeZone: "UTC" })}.</p>
      : buyer.state === "unpaid" ? <p className="panel">{t.reviewUnpaid}</p>
      : buyer.state !== "may" ? <div className="panel"><p>{t.reviewNoOrder}</p>{signIn && <p>{t.reviewSignIn} <a href={signInPath(w, here)}>{t.signIn}</a></p>}<p className="soft">{t.reviewNoOrderGuest}</p></div>
      : <>
        {own ? <p className="panel" role="status">{own.state === "refused"
          ? <>{t.reviewRefused} {own.reason && t[`why_${own.reason}`]}. {t.reviewChange}</>
          : own.state === "shown" ? t.reviewShown : t.reviewWaiting}</p>
          : s.removed !== undefined && <p className="panel" role="status">{t.reviewRemoved}</p>}
        <form className="form" method="post" action={`${here}/save`}>
          <fieldset className="starpick"><legend>{t.yourStars}</legend>
            {([5, 4, 3, 2, 1] as const).map((n) => <label className="radio" key={n}><input type="radio" name="stars" value={n} required defaultChecked={own?.stars === n} /><span>{n} · {t[`star${n}`]}</span></label>)}</fieldset>
          <label>{t.reviewWords}<textarea name="words" rows={6} maxLength={WORDS} required defaultValue={own?.words} /></label>
          <label>{t.reviewName}<input name="name" autoComplete="given-name" maxLength={NAME} required defaultValue={own?.name} aria-describedby="name-hint" /></label>
          <p className="soft" id="name-hint">{t.reviewNameHint}</p>
          <p className="soft">{t.reviewKeep} {t.reviewsRule}{own && ` ${t.reviewAgain}`}</p>
          <button>{t.sendReview}</button>
        </form>
        {own && <form method="post" action={`${here}/save`}><input type="hidden" name="remove" value="1" /><button className="plain">{t.removeReview}</button></form>}
      </>}
  </>
}

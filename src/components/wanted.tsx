import Link from "next/link"
import { Notice } from "@/components"
import type { ProductFacts } from "@/commerce/product"
import type { place } from "@/lib/page"
import { newMark } from "@/lib/requests"
import { type Draft, type Known, wantLink } from "@/lib/wanted"
import { BUYERS, MESSAGE, type Missing, MOST_WANTED, SHORT, type Talk } from "@/settings/support"
import { Once } from "./catalogue/once"
import { PageLinks } from "./page-links"

type Where = ReturnType<typeof place>

/** Beside a product that is sold out: hear when it is back. Every design puts it where its button for the basket would be. */
export function WhenBack({ facts: { w, handle, variant, stock } }: { facts: ProductFacts }) {
  const link = stock && !stock.yes ? wantLink(w, { product: handle, v: variant }) : null
  return link && <p className="wanting"><Link className="button" href={link} rel="nofollow" prefetch={false}>{w.t.wantBack}</Link></p>
}
/** Below any product: a size, colour or kind that isn't there. */
export function OtherKind({ w, handle }: { w: Where; handle: string }) {
  const link = wantLink(w, { product: handle, missing: "version" })
  return link && <p className="wanting"><Link href={link} rel="nofollow" prefetch={false}>{w.t.wantVersion}</Link></p>
}
/** Where a search found nothing, and on the help page. */
export function NotHere({ w, what }: { w: Where; what?: string }) {
  const link = wantLink(w, { what: what?.slice(0, SHORT) })
  return link && <p className="wanting"><Link className="button" href={link} rel="nofollow" prefetch={false}>{what ? w.t.wantNewGo : w.t.wantNew}</Link></p>
}

const TITLE = { back: "wantBack", version: "wantVersion", new: "wantNew" } as const
/** The form. What only some know is folded away, so that hearing when something is back takes three boxes. */
export function WantForm({ w, missing, about, what, draft = {}, error, today }: { w: Where; missing: Missing; about?: Known; /** What somebody searched for. */ what?: string; draft?: Draft; error?: string; today: string }) {
  const { t, path } = w
  return <><h1>{t[TITLE[missing]]}</h1>
    <Notice t={t} code={error} />{error && Object.keys(draft).length > 0 && <p>{t.helpKept}</p>}
    <p>{t.wantIntro}</p>
    <Once className="panel form returning" method="post" action={`${path}/wanted/send`}>
      <input type="hidden" name="mark" value={draft.mark || newMark()} />
      <input type="hidden" name="missing" value={missing} />
      {about && <><input type="hidden" name="product" value={about.p.handle} />{about.v && missing === "back" && <input type="hidden" name="variant" value={about.v.id} />}
        <p>{t.wantThis} <Link href={`${path}/products/${encodeURIComponent(about.p.handle)}${about.v ? `?v=${encodeURIComponent(about.v.id)}` : ""}`} prefetch={false}>{about.title}</Link></p></>}
      {missing === "back" && !about?.v && about && <label>{t.wantWhich}<select name="variant" required defaultValue=""><option value="">{t.helpChoose}</option>{about.p.variants.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}</select></label>}
      {missing === "version" && <label>{t.wantWhich}<input name="what" required maxLength={200} defaultValue={draft.what} /></label>}
      {missing === "new" && <label>{t.wantWhat}<input name="what" required maxLength={200} defaultValue={draft.what ?? what} aria-describedby="want-what" /><span id="want-what" className="soft">{t.wantWhatHelp}</span></label>}
      <label>{t.wantMany}<input name="quantity" type="number" inputMode="numeric" min={1} max={MOST_WANTED} required defaultValue={draft.quantity ?? 1} /></label>
      <label>{t.helpName}<input name="name" required autoComplete="name" maxLength={SHORT} defaultValue={draft.name} /></label>
      <fieldset><legend>{t.helpOne}</legend>
        <label>{t.helpEmail}<input name="email" type="email" autoComplete="email" maxLength={SHORT} defaultValue={draft.email} /></label>
        <label>{t.helpPhone}<input name="phone" type="tel" autoComplete="tel" maxLength={SHORT} defaultValue={draft.phone} /></label></fieldset>
      <details open={missing !== "back" || Boolean(draft.place || draft.by || draft.message)}><summary>{t.wantOptional}</summary>
        <label>{t.wantBuyer}<select name="buyer" defaultValue={draft.buyer ?? "retail"}>{BUYERS.map((b) => <option key={b} value={b}>{t[`buyer_${b}`]}</option>)}</select></label>
        <label>{t.wantPlace}<input name="place" maxLength={SHORT} autoComplete="address-level2" defaultValue={draft.place} /></label>
        <label>{t.wantBy}<input name="by" type="date" min={today} defaultValue={draft.by} /></label>
        <label>{t.wantMore}<textarea name="message" rows={4} maxLength={MESSAGE} defaultValue={draft.message} /></label>
      </details>
      <p className="soft">{t.helpNever}</p>
      <label className="trap" aria-hidden="true">{t.helpTrap}<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <button>{t.wantSend}</button><PageLinks w={w} of={["privacy"]} />
    </Once></>
}

/** On the customer's own page: how far it is, and the way out. */
export function WantState({ w: { t, lang }, wanted, here }: { w: Where; wanted: NonNullable<Talk["wanted"]>; here: string }) {
  if (wanted.left) return <p>{t.wantLeft}</p>
  return <><p>{t.wantPieces} <strong>{new Intl.NumberFormat(lang).format(wanted.quantity)}</strong></p>
    <p>{t.wantStep} <strong>{t[`step_${wanted.step}`]}</strong>{wanted.expected && ["buying", "coming"].includes(wanted.step) && <> {t.wantExpected} <time dateTime={wanted.expected}>{new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(wanted.expected))}</time>.</>}</p>
    <form method="post" action={`${here}/leave`}><button className="quiet">{t.wantLeave}</button></form></>
}

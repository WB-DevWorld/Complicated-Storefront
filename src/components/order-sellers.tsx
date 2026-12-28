import Link from "next/link"
import { Notice } from "@/components"
import type { PastOrder } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { placesOf, sellersIn } from "@/lib/sellers"
import { ABOUT, DISPUTE_PICTURES, DISPUTE_WORDS, RATING_WORDS, type SellersOrder } from "@/settings/sellers"
import { Once } from "./catalogue/once"
import { PictureInput } from "./momo"

type Where = ReturnType<typeof place>
type Part = SellersOrder["parts"][number]
type Dispute = Part["disputes"][number]
const Stars = ({ n, of }: { n: number; of: string }) => <span role="img" aria-label={`${n} ${of}`}>{"★".repeat(n)}{"☆".repeat(5 - n)}</span>

/** On the page of an order: who sold what, and the way to say that something is wrong or how it was. Nothing at all where only the shop itself sells. */
export async function OrderSellers({ w, o, here }: { w: Where; o: PastOrder; here: string }) {
  const { shop, t } = w
  const parts = await sellersIn(shop, o).catch((error: Error) => { console.error(JSON.stringify({ event: "sellers_unavailable", storefront: shop.id, reason: error.name })); return null })
  return parts?.map((p) => { const to = `${here}/seller/${p.part}`, open = p.disputes[0]
    return <section className="panel sold-by" key={p.part}><h2>{t.soldBySeller} {p.seller.name}</h2>
      {p.rating && <p>{t.sellerRated}: <Stars n={p.rating.stars} of={t.outOf5} /></p>}
      <ul>{open ? <li><Link href={to} prefetch={false}>{t.sellerSee}</Link></li> : p.mayOpen && <li><Link href={to} prefetch={false}>{t.sellerHelp}</Link></li>}
        {p.mayRate && <li><Link href={`${to}#rate`} prefetch={false}>{t.sellerRate}</Link></li>}</ul></section> }) ?? null
}

/** Everything a customer can do about one seller's part of their order. `act` is where the forms go. */
export function SellerPage({ w, p, here, act, error }: { w: Where; p: Part; here: string; act: string; error?: string }) {
  const { t, lang } = w, m = (n: number) => money(n / 10 ** placesOf(p.currency), p.currency, lang), nothing = !p.mayOpen && !p.disputes.length && !p.mayRate && !p.rating
  return <><p><Link href={here} prefetch={false}>{t.backToOrder}</Link></p><h1>{t.soldBySeller} {p.seller.name}</h1><Notice t={t} code={error} />
    {nothing && <p className="panel">{t.sellerNotNow}</p>}
    {p.disputes.map((d) => <OneDispute key={d.id} w={w} d={d} m={m} act={act} pictures={act.replace(/send$/, "pictures")} />)}
    {p.mayOpen && <Once className="panel form returning" method="post" action={act}><h2>{t.sellerHelp}</h2><p>{t.disputeIntro}</p><input type="hidden" name="do" value="open" />
      <label>{t.disputeAbout}<select name="about" required defaultValue=""><option value="">{t.returnChoose}</option>{ABOUT.map((x) => <option key={x} value={x}>{t[`dispute_${x}`]}</option>)}</select></label>
      <label>{t.disputeWords}<textarea name="words" rows={5} maxLength={DISPUTE_WORDS} required aria-describedby="private-hint" /></label><p className="soft" id="private-hint">{t.disputePrivate}</p>
      <label>{t.disputeAmount} ({p.currency})<input name="amount" inputMode="decimal" autoComplete="off" required defaultValue={(p.most / 10 ** placesOf(p.currency)).toFixed(placesOf(p.currency))} aria-describedby="most-hint" /></label><p className="soft" id="most-hint">{t.disputeMost} {m(p.most)}</p>
      <button>{t.disputeSend}</button></Once>}
    {(p.mayRate || p.rating) && <section className="panel" id="rate"><h2>{p.rating ? t.sellerRated : t.sellerRate}</h2>
      {p.rating && <p><Stars n={p.rating.stars} of={t.outOf5} /> {p.rating.state && <span role="status">{t[`rateSeller_${p.rating.state}`]}{p.rating.state === "refused" && ` ${t[`whyseller_${p.rating.reason}` as "whyseller_fake"] ?? ""}`}{p.rating.state === "refused" && "."}</span>}</p>}
      {p.rating?.reply && <p><strong>{t.sellerAnswered}</strong> {p.rating.reply}</p>}
      {p.mayRate && <Once className="form" method="post" action={act}><input type="hidden" name="do" value="rate" /><p>{t.rateSellerIntro}</p>
        <fieldset className="starpick"><legend>{t.yourStars}</legend>{([5, 4, 3, 2, 1] as const).map((n) => <label className="radio" key={n}><input type="radio" name="stars" value={n} required defaultChecked={p.rating?.stars === n} /><span>{n} · {t[`star${n}`]}</span></label>)}</fieldset>
        <label>{t.rateSellerWords}<textarea name="words" rows={4} maxLength={RATING_WORDS} defaultValue={p.rating?.words ?? ""} aria-describedby="rate-hint" /></label><p className="soft" id="rate-hint">{t.rateSellerKeep}</p>
        <button>{t.rateSellerSend}</button></Once>}
      {p.rating && <form method="post" action={act}><input type="hidden" name="do" value="unrate" /><button className="plain">{t.rateSellerRemove}</button></form>}</section>}
  </>
}

function OneDispute({ w: { t, lang }, d, m, act, pictures }: { w: Where; d: Dispute; m: (n: number) => string; act: string; /** Where they are. */ pictures: string }) {
  const day = (at: string) => new Date(at).toLocaleDateString(lang, { dateStyle: "long", timeZone: "UTC" }), open = d.state !== "over", until = d.state === "answering" ? d.answer_by : d.state === "decided" ? d.due_at : null
  const press = (what: string, label: string, amount?: number) => <Once method="post" action={act}><input type="hidden" name="do" value={what} /><input type="hidden" name="dispute" value={d.id} />{amount !== undefined && <input type="hidden" name="minor" value={amount} />}<button className={what === "withdraw" ? "plain" : undefined}>{label}</button></Once>
  const write = (what: string, name: string, label: string) => <Once className="form" method="post" action={act}><input type="hidden" name="do" value={what} /><input type="hidden" name="dispute" value={d.id} /><label>{name}<textarea name="words" rows={3} maxLength={DISPUTE_WORDS} required /></label><button className="quiet">{label}</button></Once>
  return <section className="panel dispute"><h2>{t[`dispute_${d.about}`]}</h2>
    <p role="status">{!until && d.state === "answering" ? t.disputeTelling : !until && d.state === "decided" ? t.disputeDeciding : t[`dispute_${d.state}`]}{until && <> <strong>{day(until)}</strong>.</>}</p>
    {d.paid_back ? <p>{t.disputeBack}: <strong>{m(d.paid_back)}</strong>. {t.disputeBackSoon}</p> : null}
    {d.offered !== null && ["answering", "judging"].includes(d.state) && <div className="dispute-offer"><p>{t.disputeOffer} <strong>{m(d.offered)}</strong>.</p>{press("accept", `${t.disputeAccept} ${m(d.offered)}`, d.offered)}</div>}
    <h3>{t.disputeSaid}</h3><ul className="dispute-told">{d.steps.map((s, i) => <li key={i}><p><strong>{t[`side_${s.side}`]}</strong> {t[`did_${s.what}` as "did_said"] ?? ""}{s.amount !== null && ` ${m(s.amount)}`}</p>{s.words && <blockquote>{s.words}</blockquote>}<time className="soft" dateTime={s.at}>{day(s.at)}</time></li>)}</ul>
    {(d.pictures.length > 0 || open) && <><h3>{t.disputePictures}</h3>
      {d.pictures.length > 0 && <ul className="dispute-pictures">{d.pictures.map((p, i) => <li key={p.id}><a href={`${pictures}/${p.id}`} target="_blank" rel="noreferrer"><img src={`${pictures}/${p.id}`} alt={`${t.disputePicture} ${i + 1}: ${t[`side_${p.side}`]}`} loading="lazy" /></a><small>{t[`side_${p.side}`]}</small>
        {p.side === "customer" && ["answering", "judging"].includes(d.state) && <Once method="post" action={act}><input type="hidden" name="do" value="picture-drop" /><input type="hidden" name="dispute" value={d.id} /><input type="hidden" name="picture" value={p.id} /><button className="plain" aria-label={`${t.disputePictureDrop}: ${t.disputePicture} ${i + 1}`}>{t.disputePictureDrop}</button></Once>}</li>)}</ul>}
      {open && d.pictures.filter((p) => p.side === "customer").length < DISPUTE_PICTURES && <Once className="form" method="post" encType="multipart/form-data" action={pictures}><input type="hidden" name="dispute" value={d.id} /><label>{t.disputePictureAdd}<PictureInput name="picture" accept="image/jpeg,image/png,image/webp" required aria-describedby="picture-hint" /></label><p className="soft" id="picture-hint">{t.disputePictureHint}</p><button className="quiet">{t.disputePictureSend}</button></Once>}</>}
    {d.state === "decided" && !d.customer_content && <>{press("accept", t.disputeContent)}{write("appeal", t.disputeAppealWhy, t.disputeAppeal)}</>}
    {open && d.state !== "decided" && write("say", t.disputeSay, t.disputeSaySend)}
    {open && d.state !== "decided" && press("withdraw", t.disputeWithdraw)}</section>
}

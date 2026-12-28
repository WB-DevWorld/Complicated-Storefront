import Link from "next/link"
import { Notice } from "@/components"
import { hasCustomers } from "@/auth/customer"
import { findsOrders } from "@/auth/find-order"
import type { place } from "@/lib/page"
import { type Asked, type Draft, helpTo, sealHelpOrder } from "@/lib/help"
import { placeOf } from "@/lib/signals"
import { newMark } from "@/lib/requests"
import { MESSAGE, SHORT, type Talk, TOPICS } from "@/settings/support"
import { fill } from "@/text/seo"
import { Once } from "./catalogue/once"
import { Blocks, Go } from "./content"
import { ContactList, PageLinks } from "./page-links"
import { WantState } from "./wanted"

type Where = ReturnType<typeof place>

/** Below a product: the way to ask about it. The WhatsApp button beside the price stays. */
export function AskAbout({ w: { shop, t, path }, handle }: { w: Where; handle: string }) {
  return helpTo(shop) ? <section className="section asking"><h2>{t.helpProduct}</h2><p><Link className="button quiet" href={`${path}/help?${new URLSearchParams({ product: handle })}#write`} rel="nofollow" prefetch={false}>{t.helpProductGo}</Link></p></section> : null
}
/** On the page of an order. The link says which order it is, and nothing else about it. */
export function HelpWithOrder({ w: { shop, t, path }, o }: { w: Where; o: { id: string; display_id: number } }) {
  return helpTo(shop) ? <p><Link href={`${path}/help?${new URLSearchParams({ o: sealHelpOrder(shop, o) })}#write`} rel="nofollow" prefetch={false}>{t.helpWithOrder}</Link></p> : null
}

/** Phone, WhatsApp, email and opening times, as far as the shop has given them. */
export function Reach({ w }: { w: Where }) {
  const { shop, t, lang } = w, { phone, whatsapp, email } = shop.brand, spot = placeOf(w), hours = shop.support?.answerHours
  if (!phone && !whatsapp && !email && !spot) return null
  return <section className="panel"><h2>{t.helpReach}</h2>
    {hours && <p>{fill(t.helpSoon, { time: new Intl.NumberFormat(lang, { style: "unit", unit: "hour", unitDisplay: "long" }).format(hours) })}</p>}
    <ContactList w={w} />
    {spot && spot.hours.length > 0 && <><h3>{t.helpOpen}</h3><ul className="reach">{spot.hours.map((h) => <li key={h.days}>{h.days}: {h.time}</li>)}{spot.closed && <li>{spot.closed}: {t.helpShut}</li>}</ul></>}
  </section>
}
export function OrderHelp({ w }: { w: Where }) {
  const { shop, t, path } = w
  return <section className="panel"><h2>{t.helpOrder}</h2><p>{t.helpOrderBody}</p>
    {hasCustomers(shop) && <p><Link className="button quiet" href={`${path}/account/orders`} prefetch={false}>{t.helpOrders}</Link></p>}
    {findsOrders(shop) && <p><Link href={`${path}/order/find`} prefetch={false}>{t.findOrderLost}</Link></p>}
    <PageLinks w={w} of={["delivery", "returns"]} /></section>
}
/** The questions the shop's own pages answer. Closed until somebody opens one, and found by the browser's own search all the same. */
export function Questions({ w, list, find }: { w: Where; list: Asked[]; find: string }) {
  const { t, path, lang } = w
  if (!list.length && !find) return null
  return <section className="section helping"><h2 id="asked">{t.helpAsked}</h2>
    <form method="get" action={`${path}/help#asked`} role="search"><label htmlFor="help-q">{t.helpFind}</label><div className="row"><input id="help-q" type="search" name="q" defaultValue={find} maxLength={100} /><button className="quiet">{t.helpSearch}</button></div></form>
    {find && <p><Link href={`${path}/help#asked`} prefetch={false}>{t.helpAll}</Link></p>}
    {!list.length && <p role="status">{helpTo(w.shop) ? t.helpNone : t.helpNoneHere}</p>}
    {list.map((q, i) => <details key={i} open={list.length === 1} lang={q.lang === lang ? undefined : q.lang}><summary>{q.ask}</summary><Blocks w={w} blocks={q.answer} /><p className="soft"><span lang={lang}>{t.helpFrom}</span> <Go w={w} to={q.from.to}>{q.from.title}</Go></p></details>)}
  </section>
}
/** The form. `about` is the product it was opened for, and `order` the one whose page it was opened from. */
export function WriteToUs({ w, about, order, draft, error }: { w: Where; about?: { handle: string; title: string }; order?: { number: number; sealed: string }; draft?: Draft; error?: string }) {
  const { t, path } = w, typed = draft?.fields ?? {}
  return <section className="section" aria-labelledby="write"><h2 id="write">{t.helpWrite}</h2>
    <Notice t={t} code={error} />{error && draft && <p>{draft.lost ? t.helpLost : t.helpKept}</p>}
    <Once className="panel form returning" method="post" action={`${path}/help/send`}>
      <input type="hidden" name="mark" value={typed.mark || newMark()} />
      {about && <><input type="hidden" name="product" value={about.handle} /><p>{t.helpThis} <Link href={`${path}/products/${encodeURIComponent(about.handle)}`} prefetch={false}>{about.title}</Link></p></>}
      {order && <><input type="hidden" name="o" value={order.sealed} /><p>{t.orderNo}: <strong>{order.number}</strong></p></>}
      <label>{t.helpAbout}<select name="topic" required defaultValue={typed.topic ?? (about ? "product" : order ? "order" : "")}><option value="">{t.helpChoose}</option>{TOPICS.map((x) => <option key={x} value={x}>{t[`topic_${x}`]}</option>)}</select></label>
      {!order && !about && <label>{t.helpNumber}<input name="number" inputMode="numeric" maxLength={40} defaultValue={typed.number} /></label>}
      <label>{t.helpName}<input name="name" required autoComplete="name" maxLength={SHORT} defaultValue={typed.name} /></label>
      <fieldset><legend>{t.helpOne}</legend>
        <label>{t.helpEmail}<input name="email" type="email" autoComplete="email" maxLength={SHORT} defaultValue={typed.email} /></label>
        <label>{t.helpPhone}<input name="phone" type="tel" autoComplete="tel" maxLength={SHORT} defaultValue={typed.phone} /></label></fieldset>
      <label>{t.helpMessage}<textarea name="message" rows={6} required maxLength={MESSAGE} defaultValue={typed.message} aria-describedby="help-never" /></label>
      <p id="help-never" className="soft">{t.helpNever}</p>
      <label className="trap" aria-hidden="true">{t.helpTrap}<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <button>{t.helpSend}</button><PageLinks w={w} of={["privacy"]} />
    </Once>
  </section>
}

/** A conversation, oldest first. What staff note for each other, and their names, never come here. */
export function TalkPage({ w, talk, here, fresh, error }: { w: Where; talk: Talk; here: string; /** The customer has just sent it. */ fresh: boolean; error?: string }) {
  const { t, lang } = w, title = { question: t.talkTitle, return: t.talkReturn, quote: t.talkQuote, wanted: t.talkWanted }[talk.kind], time = new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })
  return <>
    <h1>{fresh ? talk.wanted ? t.wantSent : t.helpSent : title}</h1>
    <div className="panel" role={fresh ? "status" : undefined}>
      <p>{t.talkNumber} <strong>{talk.ref}</strong>{talk.order && <>. {t.orderNo} {talk.order}</>}{talk.product && <>. {talk.product}</>}</p>
      {talk.wanted ? <WantState w={w} wanted={talk.wanted} here={here} /> : <p>{{ waiting: t.talkWaiting, answered: t.talkAnswered, closed: t.talkClosed }[talk.state]}</p>}
      {talk.kind === "quote" && <p>{t.talkQuoteOnly}</p>}
      {talk.stage && <p>{t.talkStage} <strong>{t[`stage_${talk.stage}`]}</strong></p>}<p className="soft">{t.talkKeep}</p>
    </div>
    <ol className="talks">{talk.list.map((m, i) => <li key={i} className="panel" data-from={m.from}><p className="soft">{m.from === "shop" ? t.talkUs : t.talkYou}, <time dateTime={m.at}>{time.format(new Date(m.at))} UTC</time></p><p className="talks__words">{m.words}</p></li>)}</ol>
    {talk.state !== "waiting" && talk.list.some((m) => m.from === "shop") && (talk.helped === null
      ? <form className="row helped" method="post" action={`${here}/rate`}><span>{t.talkHelped}</span><button className="quiet" name="helped" value="yes">{t.talkYes}</button><button className="quiet" name="helped" value="no">{t.talkNo}</button></form>
      : <p role="status">{talk.helped ? t.talkThanks : t.talkSorry}</p>)}
    {talk.full ? <p>{t.talkFull}</p> : <section className="section" aria-labelledby="write"><h2 id="write">{t.talkMore}</h2><Notice t={t} code={error} />
      <Once className="panel form returning" method="post" action={`${here}/write`}><label>{t.helpMessage}<textarea name="message" rows={5} maxLength={MESSAGE} required /></label><p className="soft">{t.helpNever}</p><button>{t.talkSend}</button></Once></section>}
  </>
}

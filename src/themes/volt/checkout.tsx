import Link from "next/link"
import type { ReactNode } from "react"
import { JoinAtCheckout, SignInAtCheckout } from "@/auth/checkout"
import type { AddressBox, AddressFacts, CheckoutFacts, DeliveryFacts, PaymentFacts } from "@/commerce/checkout"
import { Icon, Notice } from "@/components"
import { Arrives } from "@/components/arrives"
import { addressLines, CheckoutTop, Code, DeliveryLine, Off } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { RegionField } from "@/components/region"
import { Picture } from "@/media/picture"
import { Stages } from "./stages"

type Where = CheckoutFacts["w"]
type Words = Where["t"]

/**
 * The three steps before paying: one question on the page at a time, on a grey panel, with the answers so far in a short
 * table above it and the order beside it. Every form goes where the facts say, with the names of its boxes and its hidden
 * fields as they are (src/commerce/checkout.ts). All of it stays on the server: the facts hold the customer's address.
 */
export function VoltCheckout({ facts: x }: { facts: CheckoutFacts }) {
  return x.step === "address" ? <Address x={x} /> : x.step === "delivery" ? <Delivery x={x} /> : <Payment x={x} />
}

type Answer = { name: string; to: string; said: ReactNode }
function Page({ w, at, notice, before, answers = [], order, children }: { w: Where; at: 1 | 2 | 3; /** What went wrong, in words. */ notice: ReactNode; /** Signing in and the like, over the steps. */ before?: ReactNode; answers?: Answer[]; order: ReactNode; children: ReactNode }) {
  const { t, path } = w, names = [t.address, t.delivery, t.payment]
  return <>
    <CheckoutTop w={w} />
    <Stages label={t.way} at={at} steps={[{ name: t.basket, to: `${path}/basket` }, { name: names[0]!, to: `${path}/checkout` }, { name: names[1]!, to: `${path}/checkout/delivery` }, { name: names[2]! }]} />
    {notice}{before}
    <div className="buying">
      {order}
      <div className="phases">
        {answers.length > 0 && <dl className="answers">{answers.map(({ name, to, said }) => <div key={name}><dt>{name}</dt><dd>{said}</dd><dd><Link href={path + to} prefetch={false}>{t.change}<span className="unseen"> ({name})</span></Link></dd></div>)}</dl>}
        <section className="phase" data-at="now"><h1>{names[at - 1]}</h1>{children}</section>
      </div>
    </div>
  </>
}

/** The order in short, as a bill. A phone shows one line of it, and the rest when that is opened, also without scripts (styles/pay.css). */
function Order({ w, order: { lines, sum }, open, children }: { w: Where; order: CheckoutFacts["order"]; open?: boolean; children?: ReactNode }) {
  const { t, path } = w, { price, rider } = sum.delivery
  return <>
    <details className="inshort" open={open}><summary>
      <span>{t.yourOrder}<small>{t.delivery}: {price === null ? t.deliveryNext : rider ? t.toRider : price}</small></span><b className="price">{sum.total}</b><Icon name="next" />
    </summary></details>
    <aside className="sum bought" aria-labelledby="order">
      <h2 id="order">{t.yourOrder}</h2><Link href={`${path}/basket`} prefetch={false}>{t.change}<span className="unseen"> ({t.basket})</span></Link>
      <ol>{lines.map((i) => <li key={i.id}>
        <Picture picture={i.picture} alt="" sizes="4rem" />
        <p><b>{i.title}</b>{[i.kind, `${i.quantity} × ${i.each}`, i.seller !== undefined && `${t.soldBy} ${i.seller}`].filter(Boolean).map((x, n) => <small key={n}>{x}</small>)}</p>
        <span>{i.total}</span>
      </li>)}</ol>
      <dl><div><dt>{t.subtotal}</dt><dd>{sum.goods}</dd></div>
        <DeliveryLine t={t} {...sum.delivery} />
        <Off t={t} off={sum.off} codes={sum.codes} />
        <div className="all"><dt>{t.total}</dt><dd className="price">{sum.total}</dd></div></dl>
      {children}
    </aside>
  </>
}
const sentTo = ({ t }: Where, to: DeliveryFacts["to"]): Answer => ({ name: t.address, to: "/checkout", said: addressLines(to.address, to.email, to.buyer) })

function Address({ x: { w, form, ...x } }: { x: AddressFacts }) {
  const { t, country } = w, postal = form.boxes.some((b) => b.name === "postal_code")
  // Said about the box, and not read as a part of its name.
  const wrong = (b: AddressBox) => b.wrong && <span className="wrong" id={`wrong-${b.name}`} aria-hidden>{b.wrong}</span>
  const faulty = (b: AddressBox) => b.wrong ? { "aria-invalid": true, "aria-describedby": `wrong-${b.name}`, autoFocus: b.first } : {}
  const wide = (b: AddressBox) => b.name === "address_1" || b.name === "address_2" || (b.name === "name" && !postal)
  const box = (b: AddressBox) => b.name === "province" ? <RegionField key={b.name} country={country} t={t} value={b.value} more={faulty(b)}>{wrong(b)}</RegionField>
    : <label key={b.name} className={wide(b) ? "whole" : undefined}>{b.label}<input name={b.name} type={b.type} defaultValue={b.value} autoComplete={b.fill} required={b.required} maxLength={200} {...faulty(b)} />{wrong(b)}</label>
  return <Page w={w} at={1} order={<Order w={w} order={x.order} />}
    notice={x.wrong.length ? <p className="notice" role="alert">{t.checkBoxes} {x.wrong.join(", ")}.</p> : <Notice t={t} code={x.error} />}
    before={<>{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}{x.join && <JoinAtCheckout w={w} />}</>}>
    {x.saved.length > 0 && <nav className="earlier" aria-label={t.yourAddresses}>{x.saved.map((s) => <Link key={s.id} href={s.href} prefetch={false} aria-current={s.here || undefined}>{s.words}</Link>)}</nav>}
    <form className="form boxes" key={form.key} method="post" action={form.action}>
      {form.boxes.map(box)}
      <p className="whole">{t.country}: <b>{form.country}</b></p>
      {form.business && <details className="whole for-business" open={form.business.open}><summary>{t.buyerAsk}<Icon name="next" /></summary>
        <p>{t.buyerWhy}</p>
        {form.business.boxes.map(box)}
      </details>}
      {form.keep && <label className="tickbox whole"><input type="checkbox" name="keep" value="1" defaultChecked={form.keep.on} /><span>{t.keepAddress}</span></label>}
      <button className="whole">{t.next}<Icon name="next" /></button>
    </form>
    <PageLinks w={w} of={["privacy", "contact"]} />
  </Page>
}

function Delivery({ x: { w, form, ...x } }: { x: DeliveryFacts }) {
  const { t, path } = w
  return <Page w={w} at={2} order={<Order w={w} order={x.order} />} notice={<Notice t={t} code={x.error} />} answers={[sentTo(w, x.to)]}>
    {x.collect && <p>{t.collectOrder}</p>}
    {x.none ? <p>{t.noDelivery}</p> : <form className="form" method="post" action={form.action}>
      {x.sold && <p>{x.sold}</p>}
      {form.groups.length > 1 && <p>{t.sellersEach}</p>}
      {form.groups.map((g) => g.seller === null ? <Offers key={g.key} t={t} g={g} now={x.now} /> : <fieldset key={g.key}>
        <legend>{g.seller}</legend>
        <p>{g.goods.join(", ")}</p>
        {g.collect && <p>{t.sellerCollect}</p>}
        {g.ways.length ? <Offers t={t} g={g} now={x.now} /> : <p className="notice">{t.sellerNoDelivery} <a href={`${path}/basket`}>{t.basket}</a></p>}
      </fieldset>)}
      {form.open && <button>{t.next}<Icon name="next" /></button>}
    </form>}
  </Page>
}

/** What one seller offers for its goods: one white list, and what belongs to a way opens under it. */
function Offers({ t, g, now }: { t: Words; g: DeliveryFacts["form"]["groups"][number]; now: number }) {
  return <>
    {g.days && <p>{g.days}</p>}
    <ul className="sendways">{g.ways.map((o) => <li key={o.id}>
      <label><input type="radio" name={g.field} value={o.id} defaultChecked={o.on} required /><b>{o.name}</b><span className="price">{o.price}</span>{o.note && <small>{o.clock ? <Arrives terms={o.clock} now={now} /> : o.note}</small>}</label>
      {o.bus && <label className="halt">{t.station}<input name={g.station.field} maxLength={80} defaultValue={g.station.value} aria-invalid={g.station.wrong || undefined} autoFocus={g.station.first} /></label>}
      {o.more && <details><summary>{t.conditions}<span className="unseen">: {o.name}</span><Icon name="next" /></summary><p>{o.more}</p></details>}
    </li>)}</ul>
  </>
}

function Payment({ x: { w, form, ...x } }: { x: PaymentFacts }) {
  const { t } = w
  const sent: Answer = { name: t.delivery, to: "/checkout/delivery", said: x.ways.map((o) => <p key={o.key}>{o.seller !== null && <><b>{o.seller}</b><br /></>}{o.name} <span className="price">{o.price}</span>{o.clock && <><br /><small><Arrives terms={o.clock} now={x.now} /></small></>}</p>) }
  return <Page w={w} at={3} notice={<Notice t={t} code={x.error} />} answers={[sentTo(w, x.to), sent]}
    order={<Order w={w} order={x.order} open={x.code}><Code w={w} codes={x.order.sum.codes} at="pay" /></Order>}
    before={<>{x.ownSignIn && <p className="panel"><a href={x.ownSignIn}>{t.ownSignInGo}</a></p>}{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}</>}>
    {!form ? <><p className="notice" role="status">{t.noPayment}</p><Known x={x} t={t} /></> : <form className="form" method="post" action={form.action}>
      {form.hidden.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <ul className="sendways">{form.ways.map((p, i) => <li key={p.provider}><label><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><b>{p.name}</b>{p.notes.map((note) => <small key={note}>{note}</small>)}</label></li>)}</ul>
      {/* Said where the customer pays, and never in the order in short, which a phone folds away. */}
      <Known x={x} t={t} />
      <button>{t.payNow} {form.total}<Icon name="next" /></button>
    </form>}
    <PageLinks w={w} of={["returns", "privacy", "contact"]} />
  </Page>
}
/** Who sells, what tax is in the price, and what a buyer abroad has to know. */
function Known({ x, t }: { x: Pick<PaymentFacts, "sold" | "taxes" | "told">; t: Words }) {
  const lines = [x.sold, x.taxes.length > 0 && `${t.taxIn}: ${x.taxes.join(", ")}`, ...x.told].filter(Boolean)
  return lines.length > 0 && <ul className="known">{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>
}

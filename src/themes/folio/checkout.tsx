import Link from "next/link"
import type { ReactNode } from "react"
import { JoinAtCheckout, SignInAtCheckout } from "@/auth/checkout"
import type { AddressBox, AddressFacts, CheckoutFacts, DeliveryFacts, PaymentFacts } from "@/commerce/checkout"
import { Icon, Notice } from "@/components"
import { Arrives } from "@/components/arrives"
import { addressLines, CheckoutTop, Code, DeliveryLine, Off, Way } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { RegionField } from "@/components/region"
import { Picture } from "@/media/picture"

type Where = CheckoutFacts["w"]
type Words = Where["t"]

/**
 * The three steps before paying, one page each: what is settled in a few ruled rows, the step at hand under its heading,
 * and what is still to come in one line. Every form goes where the facts say, with the names of its boxes and its hidden
 * fields as they are (src/commerce/checkout.ts). All of it stays on the server: the facts hold the customer's address.
 */
export function FolioCheckout({ facts: x }: { facts: CheckoutFacts }) {
  return x.step === "address" ? <Address x={x} /> : x.step === "delivery" ? <Delivery x={x} /> : <Payment x={x} />
}

type Row = { name: string; to: string; said: ReactNode }
function Page({ w, title, notice, before, settled = [], coming = [], order, children }: { w: Where; title: string; /** What went wrong, in words. */ notice: ReactNode; /** Signing in and the like. */ before?: ReactNode; /** The answers of the steps before this one. */ settled?: Row[]; /** The names of the steps after it. */ coming?: string[]; order: ReactNode; children: ReactNode }) {
  const { t, path } = w
  return <>
    <CheckoutTop w={w} />
    <Way w={w} at={1} />
    {notice}
    <div className="folios">
      {order}
      <div className="phases">
        {before}
        {settled.length > 0 && <dl className="settled">{settled.map(({ name, to, said }) => <div key={name}><dt>{name}</dt><dd>{said}</dd><dd><Link href={path + to} prefetch={false}>{t.change}<span className="unseen"> ({name})</span></Link></dd></div>)}</dl>}
        <h1>{title}</h1>
        {children}
        {coming.length > 0 && <ol className="tocome" start={4 - coming.length}>{coming.map((name) => <li key={name}>{name}</li>)}</ol>}
      </div>
    </div>
  </>
}
const Told = ({ to }: { to: DeliveryFacts["to"] }) => addressLines(to.address, to.email, to.buyer)

/** What is being ordered, in a ruled box. A phone shows one line of it, and the rest when that is opened, also without scripts (styles/checkout.css of the shop). */
function Order({ w, order: { lines, sum }, open, children }: { w: Where; order: CheckoutFacts["order"]; open?: boolean; children?: ReactNode }) {
  const { t, path } = w, { price, rider } = sum.delivery
  return <>
    <details className="inshort" open={open}><summary>{t.yourOrder}<Icon name="next" /><small>{t.delivery}: {price === null ? t.deliveryNext : rider ? t.toRider : price}</small><b className="price">{sum.total}</b></summary></details>
    <aside className="sum" aria-labelledby="order">
      <h2 id="order">{t.yourOrder}<Link href={`${path}/basket`} prefetch={false}>{t.change}<span className="unseen"> ({t.basket})</span></Link></h2>
      <ol className="goods">{lines.map((i) => <li key={i.id}>
        <span className="cover"><Picture picture={i.picture} alt="" sizes="4rem" /><b>{i.quantity}<span className="unseen"> × </span></b></span>
        <p>{i.title}{i.kind && <small>{i.kind}</small>}{i.seller !== undefined && <small>{t.soldBy} {i.seller}</small>}<small>{i.each}</small></p>
        <span className="price">{i.total}</span>
      </li>)}</ol>
      {children}
      <dl>
        <div><dt>{t.subtotal}</dt><dd>{sum.goods}</dd></div>
        <DeliveryLine t={t} {...sum.delivery} />
        <Off t={t} off={sum.off} codes={sum.codes} />
        <div className="all"><dt>{t.total}</dt><dd className="price">{sum.total}</dd></div>
      </dl>
    </aside>
  </>
}

function Address({ x: { w, form, ...x } }: { x: AddressFacts }) {
  const { t, country } = w, postal = form.boxes.some((b) => b.name === "postal_code")
  const wide = (b: AddressBox) => b.name === "address_1" || b.name === "address_2" || (b.name === "name" && !postal)
  const box = (b: AddressBox) => {
    // Said about the box, and not read as a part of its name.
    const said = b.wrong && <span className="wrong" id={`wrong-${b.name}`} aria-hidden>{b.wrong}</span>
    const faulty = b.wrong ? { "aria-invalid": true, "aria-describedby": `wrong-${b.name}`, autoFocus: b.first } : {}
    return b.name === "province" ? <RegionField key={b.name} country={country} t={t} value={b.value} more={faulty}>{said}</RegionField>
      : <label key={b.name} className={wide(b) ? "whole" : undefined}>{b.label}<input name={b.name} type={b.type} defaultValue={b.value} autoComplete={b.fill} required={b.required} maxLength={200} {...faulty} />{said}</label>
  }
  return <Page w={w} title={t.address} coming={[t.delivery, t.payment]} order={<Order w={w} order={x.order} />}
    notice={x.wrong.length ? <p className="notice" role="alert">{t.checkBoxes} {x.wrong.join(", ")}.</p> : <Notice t={t} code={x.error} />}
    before={<>{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}{x.join && <JoinAtCheckout w={w} />}</>}>
    {x.saved.length > 0 && <nav aria-labelledby="yours"><h2 id="yours">{t.yourAddresses}</h2><ul className="offered">{x.saved.map((s) => <li key={s.id}><Link href={s.href} prefetch={false} aria-current={s.here || undefined}>{s.words}</Link></li>)}</ul></nav>}
    <form className="form boxes" key={form.key} method="post" action={form.action}>
      {form.boxes.map(box)}
      <p className="whole">{t.country}: <strong>{form.country}</strong></p>
      {form.business && <details className="whole for-business" open={form.business.open}><summary>{t.buyerAsk}<Icon name="next" /></summary><p>{t.buyerWhy}</p>{form.business.boxes.map(box)}</details>}
      {form.keep && <label className="whole tick"><input type="checkbox" name="keep" value="1" defaultChecked={form.keep.on} /><span>{t.keepAddress}</span></label>}
      <button className="whole">{t.next}</button>
    </form>
    <PageLinks w={w} of={["privacy", "contact"]} />
  </Page>
}

function Delivery({ x: { w, form, ...x } }: { x: DeliveryFacts }) {
  const { t, path } = w
  return <Page w={w} title={t.delivery} coming={[t.payment]} order={<Order w={w} order={x.order} />} notice={<Notice t={t} code={x.error} />} settled={[{ name: t.address, to: "/checkout", said: <Told to={x.to} /> }]}>
    {x.collect && <p>{t.collectOrder}</p>}
    {x.none ? <p>{t.noDelivery}</p> : <form className="form" method="post" action={form.action}>
      {x.sold && <p>{x.sold}</p>}
      {form.groups.length > 1 && <p>{t.sellersEach}</p>}
      {form.groups.map((g) => {
        const ways = <>{g.days && <p>{g.days}</p>}<ul className="offered">{g.ways.map((o) => <OneWay key={o.id} t={t} g={g} o={o} now={x.now} />)}</ul></>
        return g.seller === null ? <div key={g.key}>{ways}</div> : <fieldset key={g.key}>
          <legend>{g.seller}</legend>
          <p>{g.goods.join(", ")}</p>
          {g.collect && <p>{t.sellerCollect}</p>}
          {g.ways.length ? ways : <p className="notice">{t.sellerNoDelivery} <a href={`${path}/basket`}>{t.basket}</a></p>}
        </fieldset>
      })}
      {form.open && <button>{t.next}</button>}
    </form>}
  </Page>
}
type Group = DeliveryFacts["form"]["groups"][number]
/** One way of delivery: a row of a ruled box. Its conditions open under it, and so does the box for a bus station. */
const OneWay = ({ t, g, o, now }: { t: Words; g: Group; o: Group["ways"][number]; now: number }) => <li>
  <label><input type="radio" name={g.field} value={o.id} defaultChecked={o.on} required /><span>{o.name}{o.note && <small className="note">{o.clock ? <Arrives terms={o.clock} now={now} /> : o.note}</small>}</span><b className="price">{o.price}</b></label>
  {o.bus && <label className="station">{t.station}<input name={g.station.field} maxLength={80} defaultValue={g.station.value} aria-invalid={g.station.wrong || undefined} autoFocus={g.station.first} /></label>}
  {o.more && <details><summary>{t.conditions}<span className="unseen">: {o.name}</span><Icon name="next" /></summary><p>{o.more}</p></details>}
</li>

function Payment({ x: { w, form, ...x } }: { x: PaymentFacts }) {
  const { t } = w
  const sent = x.ways.map((o) => <p key={o.key}>{o.seller !== null && <>{o.seller}<br /></>}{o.name} <b className="price">{o.price}</b>{o.clock && <small><Arrives terms={o.clock} now={x.now} /></small>}</p>)
  // Said where the customer pays, and never in the order in short, which a phone folds away.
  const before = <div className="fine">
    {x.sold && <p>{x.sold}</p>}
    {x.taxes.length > 0 && <p>{t.taxIn}: {x.taxes.join(", ")}</p>}
    {x.told.map((line) => <p key={line}>{line}</p>)}
  </div>
  return <Page w={w} title={t.payment} notice={<Notice t={t} code={x.error} />}
    settled={[{ name: t.address, to: "/checkout", said: <Told to={x.to} /> }, { name: t.delivery, to: "/checkout/delivery", said: sent }]}
    order={<Order w={w} order={x.order} open={x.code}><Code w={w} codes={x.order.sum.codes} at="pay" /></Order>}
    before={<>{x.ownSignIn && <p className="panel"><a href={x.ownSignIn}>{t.ownSignInGo}</a></p>}{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}</>}>
    {form ? <form className="form" method="post" action={form.action}>
      {form.hidden.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <ul className="offered">{form.ways.map((p, i) => <li key={p.provider}><label><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><span>{p.name}{p.notes.map((note) => <small key={note}>{note}</small>)}</span></label></li>)}</ul>
      {before}
      <button>{t.payNow} {form.total}</button>
    </form> : <><p className="notice" role="status">{t.noPayment}</p>{before}</>}
    <PageLinks w={w} of={["returns", "privacy", "contact"]} />
  </Page>
}

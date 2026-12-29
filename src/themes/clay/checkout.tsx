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
import { Steps } from "./steps"

type Where = CheckoutFacts["w"]
type T = Where["t"]

/**
 * The three steps before paying, between rules: the name of a step on the left, and on the right its form, or what was
 * answered. The forms go where the facts say, with the names of their boxes and their hidden fields as they are
 * (src/commerce/checkout.ts). All of it stays on the server, because the facts hold the customer's address.
 */
export function ClayCheckout({ facts: x }: { facts: CheckoutFacts }) {
  return x.step === "address" ? <Address x={x} /> : x.step === "delivery" ? <Delivery x={x} /> : <Payment x={x} />
}

type Shell = { x: CheckoutFacts; at: 1 | 2 | 3; /** What went wrong, when it isn't one of the shop's messages. */ notice?: ReactNode; /** Signing in and the like, over the steps. */ before?: ReactNode; /** The answers of the steps before this one. */ done?: ReactNode[]; /** The order opened, and what stands in it besides. */ open?: boolean; more?: ReactNode; children: ReactNode }
function Shell({ x: { w, error, order }, at, notice, before, done = [], open, more, children }: Shell) {
  const { t, path } = w
  return <>
    <CheckoutTop w={w} />
    <Steps w={w} at={1} />
    {notice ?? <Notice t={t} code={error} />}{before}
    <div className="topay">
      <Order w={w} order={order} open={open}>{more}</Order>
      <div className="phases">{[[t.address, "/checkout"], [t.delivery, "/checkout/delivery"], [t.payment, ""]].map(([name, to], i) => {
        const n = i + 1
        return <section key={name} className="phase" data-at={n === at ? "now" : n < at ? "done" : "later"}>
          <header>{n === at ? <h1>{name}</h1> : <h2>{name}</h2>}{n < at && <Link href={path + to} prefetch={false}>{t.change}<span className="unseen"> ({name})</span></Link>}</header>
          {n <= at && <div>{n === at ? children : done[i]}</div>}
        </section>
      })}</div>
    </div>
  </>
}

/** The order in short. A narrow screen shows one line of it, and the rest when that is opened, also without scripts: the stylesheet hides what follows a closed line. */
function Order({ w: { t, path }, order: { lines, sum }, open, children }: { w: Where; order: CheckoutFacts["order"]; open?: boolean; children?: ReactNode }) {
  const { price, rider } = sum.delivery
  return <>
    <details className="inshort" open={open}><summary>
      <span>{t.yourOrder}<small>{t.delivery}: {price === null ? t.deliveryNext : rider ? t.toRider : price}</small></span><span className="price">{sum.total}</span><Icon name="next" />
    </summary></details>
    <aside className="reckon buying sum" aria-labelledby="buying"><h2 id="buying">{t.yourOrder}<Link href={`${path}/basket`} prefetch={false}>{t.change}<span className="unseen"> ({t.basket})</span></Link></h2>
      <ul>{lines.map((i) => <li key={i.id}><Picture picture={i.picture} alt="" sizes="4rem" />
        <p><strong>{i.title}</strong>{i.kind && <span>{i.kind}</span>}<span>{i.quantity} × {i.each}</span>{i.seller !== undefined && <span>{t.soldBy} {i.seller}</span>}</p>
        <span className="price">{i.total}</span></li>)}</ul>
      <dl><div><dt>{t.subtotal}</dt><dd>{sum.goods}</dd></div>
        <DeliveryLine t={t} {...sum.delivery} />
        <Off t={t} off={sum.off} codes={sum.codes} />
        <div className="all"><dt>{t.total}</dt><dd className="price">{sum.total}</dd></div></dl>
      {children}
    </aside>
  </>
}
const To = ({ to }: { to: DeliveryFacts["to"] }) => addressLines(to.address, to.email, to.buyer)

function Address({ x }: { x: AddressFacts }) {
  const { w, form } = x, { t, country } = w, postal = form.boxes.some((b) => b.name === "postal_code")
  // Said about the box, and not read out as a part of its name.
  const wrong = (b: AddressBox) => b.wrong && <span className="wrong" id={`wrong-${b.name}`} aria-hidden>{b.wrong}</span>
  const faulty = (b: AddressBox) => b.wrong ? { "aria-invalid": true, "aria-describedby": `wrong-${b.name}`, autoFocus: b.first } : {}
  const whole = (b: AddressBox) => b.name.startsWith("address") || (b.name === "name" && !postal)
  const box = (b: AddressBox) => b.name === "province" ? <RegionField key={b.name} country={country} t={t} value={b.value} more={faulty(b)}>{wrong(b)}</RegionField>
    : <label key={b.name} className={whole(b) ? "whole" : undefined}>{b.label}<input name={b.name} type={b.type} defaultValue={b.value} autoComplete={b.fill} required={b.required} maxLength={200} {...faulty(b)} />{wrong(b)}</label>
  return <Shell x={x} at={1} notice={x.wrong.length ? <p className="notice" role="alert">{t.checkBoxes} {x.wrong.join(", ")}.</p> : undefined}
    before={<>{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}{x.join && <JoinAtCheckout w={w} />}</>}>
    {x.saved.length > 0 && <nav className="knownto" aria-label={t.yourAddresses}><p>{t.yourAddresses}</p>
      <ul>{x.saved.map((s) => <li key={s.id}><Link href={s.href} prefetch={false} aria-current={s.here || undefined}>{s.words}</Link></li>)}</ul></nav>}
    <form className="form boxes" key={form.key} method="post" action={form.action}>
      {form.boxes.map(box)}
      <p className="whole">{t.country}: <strong>{form.country}</strong></p>
      {form.business && <details className="whole for-business" open={form.business.open}><summary>{t.buyerAsk}<Icon name="next" /></summary><p className="soft">{t.buyerWhy}</p>{form.business.boxes.map(box)}</details>}
      {form.keep && <label className="whole keepit"><input type="checkbox" name="keep" value="1" defaultChecked={form.keep.on} /><span>{t.keepAddress}</span></label>}
      <p className="whole go"><button>{t.next}</button></p>
    </form>
    <PageLinks w={w} of={["privacy", "contact"]} />
  </Shell>
}

function Delivery({ x }: { x: DeliveryFacts }) {
  const { w, form } = x, { t, path } = w
  return <Shell x={x} at={2} done={[<To key="to" to={x.to} />]}>
    {x.collect && <p>{t.collectOrder}</p>}
    {x.none ? <p className="notice">{t.noDelivery}</p> : <form className="form" method="post" action={form.action}>
      {x.sold && <p className="soft">{x.sold}</p>}
      {form.groups.length > 1 && <p>{t.sellersEach}</p>}
      {form.groups.map((g) => g.seller === null ? <Ways key={g.key} t={t} g={g} now={x.now} /> : <fieldset key={g.key}><legend>{g.seller}</legend>
        <p className="soft">{g.goods.join(", ")}</p>
        {g.collect && <p>{t.sellerCollect}</p>}
        {g.ways.length ? <Ways t={t} g={g} now={x.now} /> : <p className="notice">{t.sellerNoDelivery} <a href={`${path}/basket`}>{t.basket}</a></p>}
      </fieldset>)}
      {form.open && <p className="go"><button>{t.next}</button></p>}
    </form>}
  </Shell>
}

/** What one seller offers for its goods, as ruled rows. */
function Ways({ t, g, now }: { t: T; g: DeliveryFacts["form"]["groups"][number]; now: number }) {
  return <div className="sendby">{g.days && <p>{g.days}</p>}
    {g.ways.map((o) => <div key={o.id}>
      <label><input type="radio" name={g.field} value={o.id} defaultChecked={o.on} required /><strong>{o.name}</strong><span className="price">{o.price}</span>
        {o.note && <small>{o.clock ? <Arrives terms={o.clock} now={now} /> : o.note}</small>}</label>
      {o.more && <details><summary>{t.conditions}<span className="unseen">: {o.name}</span><Icon name="next" /></summary><p>{o.more}</p></details>}
      {o.bus && <label className="station">{t.station}<input name={g.station.field} maxLength={80} defaultValue={g.station.value} aria-invalid={g.station.wrong || undefined} autoFocus={g.station.first} /></label>}
    </div>)}
  </div>
}

function Payment({ x }: { x: PaymentFacts }) {
  const { w, form } = x, { t } = w
  const sent = <ul key="sent" className="sentby">{x.ways.map((o) => <li key={o.key}>{o.seller !== null && <strong>{o.seller}</strong>}<span>{o.name} <span className="price">{o.price}</span></span>{o.clock && <small><Arrives terms={o.clock} now={x.now} /></small>}</li>)}</ul>
  // Who sells, what tax is in it and what a buyer abroad has to know stand where the customer pays, and never in the order, which a phone folds away.
  const toKnow = (x.sold || x.taxes.length > 0 || x.told.length > 0) && <div className="toknow">
    {x.sold && <p>{x.sold}</p>}{x.taxes.length > 0 && <p>{t.taxIn}: {x.taxes.join(", ")}</p>}{x.told.length > 0 && <p>{x.told.join(" ")}</p>}</div>
  return <Shell x={x} at={3} done={[<To key="to" to={x.to} />, sent]} open={x.code} more={<Code w={w} codes={x.order.sum.codes} at="pay" />}
    before={<>{x.ownSignIn && <p className="panel"><a href={x.ownSignIn}>{t.ownSignInGo}</a></p>}{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}</>}>
    {!form ? <><p className="notice" role="status">{t.noPayment}</p>{toKnow}</> : <form className="form" method="post" action={form.action}>
      {form.hidden.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <div className="sendby">{form.ways.map((p, i) => <div key={p.provider}><label><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><strong>{p.name}</strong>{p.notes.map((note) => <small key={note}>{note}</small>)}</label></div>)}</div>
      {toKnow}
      <p className="go"><button>{t.payNow} {form.total}</button></p>
    </form>}
    <PageLinks w={w} of={["returns", "privacy", "contact"]} />
  </Shell>
}

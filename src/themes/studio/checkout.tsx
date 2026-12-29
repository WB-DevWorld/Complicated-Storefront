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

/**
 * The three steps before paying: the step at hand by its name on the band, three stations with the answers given so far,
 * and one white sheet with the form. Every form goes where the facts say, with the names of its boxes and its hidden fields
 * as they are (src/commerce/checkout.ts). All of it stays on the server, because the facts hold the customer's address.
 */
export function StudioCheckout({ facts: x }: { facts: CheckoutFacts }) {
  return x.step === "address" ? <Address x={x} /> : x.step === "delivery" ? <Delivery x={x} /> : <Payment x={x} />
}

const BACK = ["/checkout", "/checkout/delivery"]
function Page({ w, at, notice, before, done = [], order, children }: { w: Where; at: 0 | 1 | 2; /** What went wrong, in words. */ notice: ReactNode; /** Signing in and the like, over the stations. */ before?: ReactNode; /** The answers of the steps before this one. */ done?: ReactNode[]; order: ReactNode; children: ReactNode }) {
  const { t, path } = w, names = [t.address, t.delivery, t.payment]
  return <div className="phases checkpage">
    <CheckoutTop w={w} />
    <header className="band low"><div className="wrap"><div className="phase" data-at="now"><Steps w={w} at={1} /><h1>{names[at]}</h1></div></div></header>
    {notice}
    <div className="checkcols">
      {order}
      <div className="given">
        {before}
        <ol className="stations">{names.map((name, i) => <li key={name} data-at={i === at ? "now" : i < at ? "done" : "later"} aria-current={i === at ? "step" : undefined}>
          <i aria-hidden>{i < at ? "✓" : i + 1}</i><strong>{name}</strong>
          {i < at && <><Link href={path + BACK[i]} prefetch={false}>{t.change}<span className="unseen"> ({name})</span></Link><div>{done[i]}</div></>}
        </li>)}</ol>
        <section className="fillin" aria-label={names[at]}>{children}</section>
      </div>
    </div>
  </div>
}

/** The order in short. A phone shows one line of it, and the rest when that is opened, also without scripts (styles/pay.css). */
function Order({ w, order: { lines, sum }, open, children }: { w: Where; order: CheckoutFacts["order"]; open?: boolean; children?: ReactNode }) {
  const { t, path } = w, { price, rider } = sum.delivery
  return <>
    <details className="inshort" open={open}><summary><Icon name="basket" /><span>{t.yourOrder}<small>{t.delivery}: {price === null ? t.deliveryNext : rider ? t.toRider : price}</small></span><b className="price">{sum.total}</b><Icon name="next" /></summary></details>
    <section className="sum reckon" aria-labelledby="order"><h2 id="order">{t.yourOrder}<Link href={`${path}/basket`} prefetch={false}>{t.change}<span className="unseen"> ({t.basket})</span></Link></h2>
      <ul>{lines.map((i) => <li key={i.id}>
        <span><Picture picture={i.picture} alt="" sizes="4.5rem" /></span>
        <p><strong>{i.title}</strong>{i.kind && <small>{i.kind}</small>}<small>{i.quantity} × {i.each}</small>{i.seller !== undefined && <small>{t.soldBy} {i.seller}</small>}</p>
        <b>{i.total}</b>
      </li>)}</ul>
      <dl><div><dt>{t.subtotal}</dt><dd>{sum.goods}</dd></div>
        <DeliveryLine t={t} {...sum.delivery} />
        <Off t={t} off={sum.off} codes={sum.codes} />
        <div className="all"><dt>{t.total}</dt><dd><strong className="price">{sum.total}</strong></dd></div></dl>
      {children}
    </section>
  </>
}
const To = ({ to }: { to: DeliveryFacts["to"] }) => addressLines(to.address, to.email, to.buyer)

function Address({ x: { w, form, ...x } }: { x: AddressFacts }) {
  const { t, country } = w
  // Said about the box, and not read as a part of its name.
  const wrong = (b: AddressBox) => b.wrong && <span className="wrong" id={`wrong-${b.name}`} aria-hidden>{b.wrong}</span>
  const faulty = (b: AddressBox) => b.wrong ? { "aria-invalid": true, "aria-describedby": `wrong-${b.name}`, autoFocus: b.first } : {}
  const box = (b: AddressBox) => b.name === "province" ? <RegionField key={b.name} country={country} t={t} value={b.value} more={faulty(b)}>{wrong(b)}</RegionField>
    : <label key={b.name} className={/^(name|address_)/.test(b.name) ? "whole" : undefined}>{b.label}<input name={b.name} type={b.type} defaultValue={b.value} autoComplete={b.fill} required={b.required} maxLength={200} {...faulty(b)} />{wrong(b)}</label>
  return <Page w={w} at={0} order={<Order w={w} order={x.order} />}
    notice={x.wrong.length ? <p className="notice" role="alert">{t.checkBoxes} {x.wrong.join(", ")}.</p> : <Notice t={t} code={x.error} />}
    before={<>{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}{x.join && <JoinAtCheckout w={w} />}</>}>
    {x.saved.length > 0 && <nav className="lived" aria-label={t.yourAddresses}><h2>{t.yourAddresses}</h2><ul>
      {x.saved.map((s) => <li key={s.id}><Link href={s.href} prefetch={false} aria-current={s.here || undefined}>{s.words}</Link></li>)}
    </ul></nav>}
    <form className="form boxes" key={form.key} method="post" action={form.action}>
      {form.boxes.map(box)}
      <p className="whole"><Icon name="place" />{t.country}: <strong>{form.country}</strong></p>
      {form.business && <details className="whole for-business" open={form.business.open}><summary>{t.buyerAsk}<Icon name="next" /></summary>
        <p className="soft">{t.buyerWhy}</p>
        {form.business.boxes.map(box)}
      </details>}
      {form.keep && <label className="radio whole"><input type="checkbox" name="keep" value="1" defaultChecked={form.keep.on} /><span>{t.keepAddress}</span></label>}
      <button className="whole">{t.next}<Icon name="next" /></button>
    </form>
    <PageLinks w={w} of={["privacy", "contact"]} />
  </Page>
}

function Delivery({ x: { w, form, ...x } }: { x: DeliveryFacts }) {
  const { t, path } = w
  return <Page w={w} at={1} order={<Order w={w} order={x.order} />} notice={<Notice t={t} code={x.error} />} done={[<To key="to" to={x.to} />]}>
    {x.collect && <p>{t.collectOrder}</p>}
    {x.none ? <p>{t.noDelivery}</p> : <form className="form" method="post" action={form.action}>
      {x.sold && <p className="soft">{x.sold}</p>}
      {form.groups.length > 1 && <p>{t.sellersEach}</p>}
      {form.groups.map((g) => g.seller === null ? <Ways key={g.key} t={t} g={g} now={x.now} /> : <fieldset key={g.key}>
        <legend>{g.seller}</legend>
        <p className="soft">{g.goods.join(", ")}</p>
        {g.collect && <p>{t.sellerCollect}</p>}
        {g.ways.length ? <Ways t={t} g={g} now={x.now} /> : <p className="notice">{t.sellerNoDelivery} <a href={`${path}/basket`}>{t.basket}</a></p>}
      </fieldset>)}
      {form.open && <button>{t.next}<Icon name="next" /></button>}
    </form>}
  </Page>
}

/** What one seller offers for its goods, each way on a tile. */
function Ways({ t, g, now }: { t: Where["t"]; g: DeliveryFacts["form"]["groups"][number]; now: number }) {
  return <>
    {g.days && <p>{g.days}</p>}
    {g.ways.map((o) => <div className="pickable" key={o.id}>
      <label><input type="radio" name={g.field} value={o.id} defaultChecked={o.on} required /><strong>{o.name}</strong><b className="price">{o.price}</b>
        {o.note && <small>{o.clock ? <Arrives terms={o.clock} now={now} /> : o.note}</small>}</label>
      {o.more && <details><summary>{t.conditions}<span className="unseen">: {o.name}</span><Icon name="next" /></summary><p>{o.more}</p></details>}
      {o.bus && <label className="at">{t.station}<input name={g.station.field} maxLength={80} defaultValue={g.station.value} aria-invalid={g.station.wrong || undefined} autoFocus={g.station.first} /></label>}
    </div>)}
  </>
}

function Payment({ x: { w, form, ...x } }: { x: PaymentFacts }) {
  const { t } = w
  const sent = x.ways.map((o) => <p key={o.key}>{o.seller !== null && <><b>{o.seller}</b><br /></>}{o.name} <span className="price">{o.price}</span>{o.clock && <><br /><Arrives terms={o.clock} now={x.now} /></>}</p>)
  // Said where the customer pays, and never in the order in short, which a phone folds away.
  const known = <div className="known">
    {x.sold && <p>{x.sold}</p>}
    {x.taxes.length > 0 && <p>{t.taxIn}: {x.taxes.join(", ")}</p>}
    {x.told.length > 0 && <p>{x.told.join(" ")}</p>}
  </div>
  return <Page w={w} at={2} notice={<Notice t={t} code={x.error} />} done={[<To key="to" to={x.to} />, sent]}
    order={<Order w={w} order={x.order} open={x.code}><Code w={w} codes={x.order.sum.codes} at="pay" /></Order>}
    before={<>{x.ownSignIn && <p className="panel"><a href={x.ownSignIn}>{t.ownSignInGo}</a></p>}{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}</>}>
    {!form ? <><p role="status">{t.noPayment}</p>{known}</> : <form className="form" method="post" action={form.action}>
      {form.hidden.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {form.ways.map((p, i) => <div className="pickable" key={p.provider}><label><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><strong>{p.name}</strong>{p.notes.map((note) => <small key={note}>{note}</small>)}</label></div>)}
      {known}
      <button>{t.payNow} {form.total}</button>
    </form>}
    <PageLinks w={w} of={["returns", "privacy", "contact"]} />
  </Page>
}

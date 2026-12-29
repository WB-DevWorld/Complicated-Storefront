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
type T = Where["t"]

/**
 * The three steps before paying: the one at hand on a white card, what is done above it with its answer, and what is
 * left as names under it. The order stands beside them. Forms, boxes and hidden fields are the foundation's
 * (src/commerce/checkout.ts), and everything here stays on the server, because the facts hold the customer's address.
 */
export function BloomCheckout({ facts: x }: { facts: CheckoutFacts }) {
  if (x.step === "address") return <Address x={x} />
  return x.step === "delivery" ? <Delivery x={x} /> : <Payment x={x} />
}

type Frame = { w: Where; /** Which step, from 0. */ at: 0 | 1 | 2; notice: ReactNode; before?: ReactNode; /** What was answered in the steps before. */ told?: ReactNode[]; order: ReactNode; children: ReactNode }
function Counter({ w, at, notice, before, told = [], order, children }: Frame) {
  const { t, path } = w, names = [t.address, t.delivery, t.payment], ways = [`${path}/checkout`, `${path}/checkout/delivery`]
  return <>
    <CheckoutTop w={w} />
    <Way w={w} at={1} />
    {notice}{before}
    <div className="counter">
      {order}
      <div className="phases">
        {told.map((answer, i) => <section key={names[i]} className="phase" data-at="done">
          <h2>{names[i]}</h2>{answer}
          <Link href={ways[i]!} prefetch={false}>{t.change}<span className="unseen"> ({names[i]})</span></Link>
        </section>)}
        <section className="phase" data-at="now"><h1>{names[at]}</h1>{children}</section>
        {names.slice(at + 1).map((name) => <section key={name} className="phase" data-at="later"><h2>{name}</h2></section>)}
      </div>
    </div>
  </>
}

/** The order as a bill. A phone shows its total in one line, and the rest when that is opened, also without scripts (styles/checkout.css). */
function Bill({ w: { t, path }, order: { lines, sum }, open, children }: { w: Where; order: CheckoutFacts["order"]; open?: boolean; children?: ReactNode }) {
  const { price, rider } = sum.delivery
  return <>
    <details className="inshort" open={open}><summary>
      <span>{t.yourOrder}<small className="soft">{t.delivery}: {price === null ? t.deliveryNext : rider ? t.toRider : price}</small></span><span className="price">{sum.total}</span><Icon name="next" />
    </summary></details>
    <section className="panel billed" aria-labelledby="bill">
      <h2 id="bill">{t.yourOrder}</h2>
      <Link href={`${path}/basket`} prefetch={false}>{t.change}<span className="unseen"> ({t.basket})</span></Link>
      <table>
        <thead><tr><th scope="col" colSpan={2}>{t.product}</th><th scope="col">{t.subtotal}</th></tr></thead>
        <tbody>{lines.map((i) => <tr key={i.id}>
          <td><Picture picture={i.picture} alt="" sizes="4rem" /></td>
          <th scope="row">{i.title}{i.kind && <small>{i.kind}</small>}<small>{i.quantity} × {i.each}</small>{i.seller !== undefined && <small>{t.soldBy} {i.seller}</small>}</th>
          <td>{i.total}</td>
        </tr>)}</tbody>
      </table>
      <dl>
        <div><dt>{t.subtotal}</dt><dd>{sum.goods}</dd></div>
        <DeliveryLine t={t} {...sum.delivery} />
        <Off t={t} off={sum.off} codes={sum.codes} />
        <div className="all"><dt>{t.total}</dt><dd className="price">{sum.total}</dd></div>
      </dl>
      {children}
    </section>
  </>
}

function Address({ x: { w, form, saved, wrong, error, order, signIn, join } }: { x: AddressFacts }) {
  const { t, country } = w
  return <Counter w={w} at={0} order={<Bill w={w} order={order} />}
    notice={wrong.length > 0 ? <p className="notice" role="alert">{t.checkBoxes} {wrong.join(", ")}.</p> : <Notice t={t} code={error} />}
    before={<>{signIn && <SignInAtCheckout w={w} path={signIn} />}{join && <JoinAtCheckout w={w} />}</>}>
    {saved.length > 0 && <><h2 className="unseen" id="yours">{t.yourAddresses}</h2><ul className="yours" aria-labelledby="yours">
      {saved.map((s) => <li key={s.id}><Link href={s.href} prefetch={false} aria-current={s.here || undefined}>{s.words}</Link></li>)}
    </ul></>}
    <form className="form" key={form.key} method="post" action={form.action}>
      <p className="soft">{t.country}: <strong>{form.country}</strong></p>
      <div className="pairs">{form.boxes.map((b) => <Box key={b.name} b={b} t={t} country={country} />)}</div>
      {form.business && <details className="for-business" open={form.business.open}><summary>{t.buyerAsk}<Icon name="next" /></summary>
        <p className="soft">{t.buyerWhy}</p>
        <div className="pairs">{form.business.boxes.map((b) => <Box key={b.name} b={b} t={t} country={country} />)}</div>
      </details>}
      {form.keep && <label className="tick"><input type="checkbox" name="keep" value="1" defaultChecked={form.keep.on} /><span>{t.keepAddress}</span></label>}
      <button>{t.next}</button>
    </form>
    <PageLinks w={w} of={["privacy", "contact"]} />
  </Counter>
}
/** One box, with what is wrong with it said about the box and not read as a part of its name. */
function Box({ b, t, country }: { b: AddressBox; t: T; country: string }) {
  const id = `wrong-${b.name}`, wrong = b.wrong && <span className="wrong" id={id} aria-hidden>{b.wrong}</span>
  const more = b.wrong ? { "aria-invalid": true, "aria-describedby": id, autoFocus: b.first } : {}
  if (b.name === "province") return <RegionField country={country} t={t} value={b.value} more={more}>{wrong}</RegionField>
  return <label data-box={b.name}>{b.label}<input name={b.name} type={b.type} defaultValue={b.value} autoComplete={b.fill} required={b.required} maxLength={200} {...more} />{wrong}</label>
}

function Delivery({ x: { w, form, now, to, order, collect, none, sold, error } }: { x: DeliveryFacts }) {
  const { t, path } = w, groups = form.groups
  return <Counter w={w} at={1} order={<Bill w={w} order={order} />} notice={<Notice t={t} code={error} />} told={[addressLines(to.address, to.email, to.buyer)]}>
    {collect && <p>{t.collectOrder}</p>}
    {none ? <p>{t.noDelivery}</p> : <form className="form" method="post" action={form.action}>
      {sold && <p className="soft">{sold}</p>}
      {groups.length > 1 && <p>{t.sellersEach}</p>}
      {groups.map((g) => g.seller === null ? <Choices key={g.key} t={t} g={g} now={now} /> : <fieldset key={g.key}><legend>{g.seller}</legend>
        <p className="soft">{g.goods.join(", ")}</p>
        {g.collect && <p>{t.sellerCollect}</p>}
        {g.ways.length > 0 ? <Choices t={t} g={g} now={now} /> : <p className="notice">{t.sellerNoDelivery} <a href={`${path}/basket`}>{t.basket}</a></p>}
      </fieldset>)}
      {form.open && <button>{t.next}</button>}
    </form>}
  </Counter>
}
/** The ways one seller offers, as lines of one list. What is chosen opens its bus station and conditions are one tap away. */
function Choices({ t, g, now }: { t: T; g: DeliveryFacts["form"]["groups"][number]; now: number }) {
  return <>{g.days && <p>{g.days}</p>}
    <ul className="picks-of">{g.ways.map((o) => <li key={o.id}>
      <label><input type="radio" name={g.field} value={o.id} defaultChecked={o.on} required /><span>{o.name}</span><span className="price">{o.price}</span>
        {o.note && <small className="note">{o.clock ? <Arrives terms={o.clock} now={now} /> : o.note}</small>}</label>
      {o.more && <details><summary>{t.conditions}<span className="unseen">: {o.name}</span></summary><p>{o.more}</p></details>}
      {o.bus && <label className="stop">{t.station}<input name={g.station.field} maxLength={80} defaultValue={g.station.value} aria-invalid={g.station.wrong || undefined} autoFocus={g.station.first} /></label>}
    </li>)}</ul></>
}

function Payment({ x }: { x: PaymentFacts }) {
  const { w, form, order, ways, now, to } = x, { t } = w
  const sent = <div key="sent">{ways.map((o) => <p key={o.key}>{o.seller !== null && <>{o.seller}<br /></>}{o.name} <span className="price">{o.price}</span>{o.clock && <><br /><small><Arrives terms={o.clock} now={now} /></small></>}</p>)}</div>
  /* Who sells, what tax is in the price, and what a buyer abroad has to know: where the customer pays, never in the bill that a phone folds away. */
  const known = <div className="known">{x.sold && <p>{x.sold}</p>}{x.taxes.length > 0 && <p>{t.taxIn}: {x.taxes.join(", ")}</p>}{x.told.length > 0 && <p>{x.told.join(" ")}</p>}</div>
  return <Counter w={w} at={2} notice={<Notice t={t} code={x.error} />} told={[<div key="to">{addressLines(to.address, to.email, to.buyer)}</div>, sent]}
    order={<Bill w={w} order={order} open={x.code}><Code w={w} codes={order.sum.codes} at="pay" /></Bill>}
    before={<>{x.ownSignIn && <p className="panel"><a href={x.ownSignIn}>{t.ownSignInGo}</a></p>}{x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}</>}>
    {form ? <form className="form" method="post" action={form.action}>
      {form.hidden.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <ul className="picks-of">{form.ways.map((p, i) => <li key={p.provider}><label><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><span>{p.name}</span>{p.notes.map((note) => <small className="note" key={note}>{note}</small>)}</label></li>)}</ul>
      {known}
      <button>{t.payNow} {form.total}</button>
    </form> : <><p role="status">{t.noPayment}</p>{known}</>}
    <PageLinks w={w} of={["returns", "privacy", "contact"]} />
  </Counter>
}

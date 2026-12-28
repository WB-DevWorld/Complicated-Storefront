import Link from "next/link"
import type { ReactNode } from "react"
import { JoinAtCheckout, SignInAtCheckout } from "@/auth/checkout"
import type { AddressBox, AddressFacts, CheckoutFacts, DeliveryFacts, PaymentFacts } from "@/commerce/checkout"
import { Icon, Notice } from "@/components"
import { Arrives } from "./arrives"
import { addressLines, CheckoutTop, Code, InShort, Parts, Way } from "./checkout"
import { PageLinks } from "./page-links"
import { RegionField } from "./region"

/** The usual checkout, for every design whose theme doesn't draw its own. */
export function CheckoutView({ facts: x }: { facts: CheckoutFacts }) {
  return x.step === "address" ? <Address x={x} /> : x.step === "delivery" ? <Delivery x={x} /> : <Payment x={x} />
}
const Top = ({ w, notice }: { w: CheckoutFacts["w"]; notice: ReactNode }) => <><CheckoutTop w={w} /><Way w={w} at={1} />{notice}</>
const To = ({ to }: { to: DeliveryFacts["to"] }) => addressLines(to.address, to.email, to.buyer)

function Address({ x: { w, form, ...x } }: { x: AddressFacts }) {
  const { t, country } = w, postal = form.boxes.some((b) => b.name === "postal_code")
  // Not read as part of the box's name, but as what is said about it.
  const wrong = (b: AddressBox) => b.wrong && <span className="wrong" id={`wrong-${b.name}`} aria-hidden>{b.wrong}</span>
  const faulty = (b: AddressBox) => (b.wrong ? { "aria-invalid": true, "aria-describedby": `wrong-${b.name}`, autoFocus: b.first } : {})
  const wide = (b: AddressBox) => b.name === "address_1" || b.name === "address_2" || (b.name === "name" && !postal)
  const box = (b: AddressBox) => b.name === "province" ? <RegionField key={b.name} country={country} t={t} value={b.value} more={faulty(b)}>{wrong(b)}</RegionField>
    : <label key={b.name} className={wide(b) ? "whole" : undefined}>{b.label}<input name={b.name} type={b.type} defaultValue={b.value} autoComplete={b.fill} required={b.required} maxLength={200} {...faulty(b)} />{wrong(b)}</label>
  return <>
    <Top w={w} notice={x.wrong.length ? <p className="notice" role="alert">{t.checkBoxes} {x.wrong.join(", ")}.</p> : <Notice t={t} code={x.error} />} />
    {x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}
    {x.join && <JoinAtCheckout w={w} />}
    {x.saved.length > 0 && <nav className="panel" aria-label={t.yourAddresses}><p>{t.yourAddresses}</p><ul>
      {x.saved.map((s) => <li key={s.id}><Link href={s.href} prefetch={false} aria-current={s.here || undefined}>{s.words}</Link></li>)}
    </ul></nav>}
    <div className="till">
    <InShort w={w} order={x.order} edit />
    <Parts w={w} at={1}><form className="form boxes" key={form.key} method="post" action={form.action}>
      {form.boxes.map(box)}
      <p className="whole">{t.country}: {form.country}</p>
      {form.business && <details className="whole for-business" open={form.business.open}><summary>{t.buyerAsk}<Icon name="next" /></summary>
        <p className="soft">{t.buyerWhy}</p>
        {form.business.boxes.map(box)}
      </details>}
      {form.keep && <label className="radio whole"><input type="checkbox" name="keep" value="1" defaultChecked={form.keep.on} /><span>{t.keepAddress}</span></label>}
      <button className="whole">{t.next}</button>
    </form><PageLinks w={w} of={["privacy", "contact"]} /></Parts></div>
  </>
}

function Delivery({ x: { w, form, ...x } }: { x: DeliveryFacts }) {
  const { t, path } = w
  return <>
    <Top w={w} notice={<Notice t={t} code={x.error} />} />
    <div className="till">
    <InShort w={w} order={x.order} edit />
    <Parts w={w} at={2} done={[<To key="to" to={x.to} />]}>{x.collect && <p>{t.collectOrder}</p>}{x.none ? <p>{t.noDelivery}</p> :
      <form className="form" method="post" action={form.action}>
        {x.sold && <p className="soft">{x.sold}</p>}
        {form.groups.length > 1 && <p>{t.sellersEach}</p>}
        {form.groups.map((g) => g.seller === null ? <Options key={g.key} t={t} g={g} now={x.now} /> : <fieldset key={g.key}>
          <legend>{g.seller}</legend>
          <p className="soft">{g.goods.join(", ")}</p>
          {g.collect && <p>{t.sellerCollect}</p>}
          {g.ways.length ? <Options t={t} g={g} now={x.now} /> : <p className="notice">{t.sellerNoDelivery} <a href={`${path}/basket`}>{t.basket}</a></p>}
        </fieldset>)}
        {form.open && <button>{t.next}</button>}
      </form>}</Parts></div>
  </>
}

/** What one seller offers for its goods. */
function Options({ t, g, now }: { t: DeliveryFacts["w"]["t"]; g: DeliveryFacts["form"]["groups"][number]; now: number }) {
  return <>
    {g.days && <p>{g.days}</p>}
    {g.ways.map((o) => <div className="way-to" key={o.id}><label className="radio">
        <input type="radio" name={g.field} value={o.id} defaultChecked={o.on} required />
        <strong>{o.name}</strong>
        <span className="price">{o.price}</span>
        {o.note && <span className="soft note">{o.clock ? <Arrives terms={o.clock} now={now} /> : o.note}</span>}
      </label>
        {o.more && <details><summary>{t.conditions}<span className="unseen">: {o.name}</span><Icon name="next" /></summary><p className="soft">{o.more}</p></details>}
        {o.bus && <label>{t.station}<input name={g.station.field} maxLength={80} defaultValue={g.station.value} aria-invalid={g.station.wrong || undefined} autoFocus={g.station.first} /></label>}
      </div>)}
  </>
}

function Payment({ x: { w, form, ...x } }: { x: PaymentFacts }) {
  const { t } = w
  const ways = x.ways.map((o) => <p key={o.key}>{o.seller !== null && <><strong>{o.seller}</strong><br /></>}{o.name} <span className="price">{o.price}</span>{o.clock && <><br /><span className="soft"><Arrives terms={o.clock} now={x.now} /></span></>}</p>)
  return <>
    <Top w={w} notice={<Notice t={t} code={x.error} />} />
    {x.ownSignIn && <p className="panel"><a href={x.ownSignIn}>{t.ownSignInGo}</a></p>}
    {x.signIn && <SignInAtCheckout w={w} path={x.signIn} />}
    <div className="till">
      <InShort w={w} order={x.order} edit open={x.code}>
        <Code w={w} codes={x.order.sum.codes} at="pay" />
      </InShort>
      <Parts w={w} at={3} done={[<To key="to" to={x.to} />, ways.length > 1 ? <div key="delivery">{ways}</div> : ways[0]]}>
        {/* Here and not in the order in short, which is folded on a phone: who sells is said where the customer pays. */}
        {x.sold && <p className="soft">{x.sold}</p>}
        {x.taxes.length > 0 && <p className="soft">{t.taxIn}: {x.taxes.join(", ")}</p>}
        {x.told.length > 0 && <p className="panel">{x.told.join(" ")}</p>}
        {!form ? <p className="panel" role="status">{t.noPayment}</p> : <form className="form" method="post" action={form.action}>
          {form.hidden.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
          {form.ways.map((p, i) => <label className="radio" key={p.provider}><input type="radio" name="provider" value={p.provider} defaultChecked={i === 0} required /><span>{p.name}{p.notes.map((note) => <small key={note} className="soft momo-note">{note}</small>)}</span></label>)}
          <button>{t.payNow} {form.total}</button>
        </form>}
        <PageLinks w={w} of={["returns", "privacy", "contact"]} />
      </Parts>
    </div>
  </>
}

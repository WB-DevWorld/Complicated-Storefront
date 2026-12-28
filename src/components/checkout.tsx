import { Email, WithEmail } from "@/components/email"
import { Brand } from "@/components"
import { Icon } from "@/components/icons"
import Link from "next/link"
import type { ReactNode } from "react"
import { type Counted, type Summed, summaryOf } from "@/commerce/summary"
import type { Buyer } from "@/lib/buyer"
import type { Cart, Line } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"

/** Parts of the basket, the checkout and the order page in the usual look. A design changes it through its stylesheet, or draws its own basket and checkout (src/themes/contract.ts). */
type Where = Pick<ReturnType<typeof place>, "shop" | "lang" | "t" | "path">

/** Where the customer is: basket, checkout, order placed. Only the basket can be gone back to, and not once it is an order. */
export function Way({ w, at }: { w: Where; at: 0 | 1 | 2 }) {
  const { t, path } = w
  return <ol className="way" aria-label={t.way}>{[t.basket, t.checkout, t.placed].map((name, i) =>
    <li key={name} aria-current={i === at ? "step" : undefined}>{i === 0 && at === 1 ? <Link href={`${path}/basket`} prefetch={false}>{name}</Link> : <span>{name}</span>}</li>)}</ol>
}

/** Above the checkout in place of the shop's menus, search and lower bar, which its stylesheet hides: back to the basket, whose shop this is, and help. */
export function CheckoutTop({ w: { shop, t, path } }: { w: Where }) {
  const { phone, whatsapp, email } = shop.brand
  const help = whatsapp ? { to: `https://wa.me/${whatsapp}`, by: "WhatsApp" } : phone ? { to: `tel:${phone.replace(/\s/g, "")}`, by: phone } : null
  return <div className="calm">
    <Link href={`${path}/basket`} prefetch={false}><Icon name="next" />{t.basket}</Link>
    <Brand shop={shop} href={path} />
    {help ? <a href={help.to} target="_blank" rel="noopener"><Icon name="help" />{t.helpMe}<span className="unseen"> ({help.by})</span></a> : email && <Email to={email} words={t.helpMe} />}
  </div>
}

/**
 * The checkout's three parts, all on the page at every step: what is done in short with a way back,
 * the one at hand in full, and what comes after as a name only.
 */
export function Parts({ w, at, done = [], children }: { w: Where; at: 1 | 2 | 3; done?: ReactNode[]; children: ReactNode }) {
  const { t, path } = w
  const parts = [{ name: t.address, to: "/checkout" }, { name: t.delivery, to: "/checkout/delivery" }, { name: t.payment, to: "" }]
  return <div className="phases">{parts.map(({ name, to }, i) => {
    const n = i + 1, title = <><span className="num" aria-hidden>{n}.</span>{name}</>
    return <section key={name} className="phase" data-at={n === at ? "now" : n < at ? "done" : "later"}>
      {n === at ? <h1>{title}</h1> : <h2>{title}{n < at && <Link href={path + to} prefetch={false}>{t.change}<span className="unseen"> ({name})</span></Link>}</h2>}
      {n === at ? children : n < at && <div className="told">{done[i]}</div>}
    </section>
  })}</div>
}

export const LinePicture = ({ w, line, sizes = "5rem" }: { w: Where; line: Pick<Line, "thumbnail">; sizes?: string }) =>
  <Picture picture={picturesOf({ thumbnail: line.thumbnail }, null, w.shop)[0]} alt="" sizes={sizes} />

export const addressLines = (a: NonNullable<Cart["shipping_address"]>, email?: string | null, buyer?: Buyer) =>
  <p>{buyer && <>{buyer.business_name}{buyer.tin && ` (TIN ${buyer.tin})`}<br /></>}{a.first_name} {a.last_name}<br />{a.address_1}{a.address_2 && <><br />{a.address_2}</>}<br />{a.city}, {a.province}{a.postal_code && ` ${a.postal_code}`}<br />{a.phone}{email && <><br /><WithEmail>{email}</WithEmail></>}</p>

/** The order in short, for a page that has the basket or the order itself and not yet its facts. */
export function Summary({ w, of, delivery, delivered, by, ...rest }: { w: Where; of: Counted; /** The name of the delivery, once it is chosen. */ delivery?: string; delivered?: boolean; /** Who sells each line, when several do. */ by?: Map<string, string> } & Shown) {
  return <InShort w={w} order={summaryOf(w, of, { chosen: Boolean(delivery || delivered), delivery, by })} {...rest} />
}
type Shown = { edit?: boolean; /** Opened from the start on a narrow screen too. */ open?: boolean; children?: ReactNode }

/**
 * The order in short, beside the forms. `children` come below the total. While the customer still fills
 * in forms (`edit`), a narrow screen shows one line of it with the total, and the rest when they open
 * that line. It works without scripts: the stylesheet hides the order while the line before it is closed.
 */
export function InShort({ w, order: { lines, sum }, edit, open, children }: { w: Where; order: Summed } & Shown) {
  const { t, path } = w, { price, rider } = sum.delivery
  return <>{edit && <details className="inshort" open={open}><summary>
    <span>{t.yourOrder}<small className="soft">{t.delivery}: {price === null ? t.deliveryNext : rider ? t.toRider : price}</small></span>
    <span className="price">{sum.total}</span><Icon name="next" />
  </summary></details>}<section className="panel sum">
    <h2>{t.yourOrder}{edit && <Link href={`${path}/basket`} prefetch={false}>{t.change}<span className="unseen"> ({t.basket})</span></Link>}</h2>
    <p className="heads" aria-hidden><span>{t.product}</span><span>{t.subtotal}</span></p>
    <ul>{lines.map((i) => <li key={i.id}>
      <Picture picture={i.picture} alt="" sizes="5rem" />
      <span>{i.title} {i.kind && <span className="soft">{i.kind}</span>}<span className="soft">{i.quantity} × {i.each}</span>{i.seller !== undefined && <span className="soft">{t.soldBy} {i.seller}</span>}</span>
      <span>{i.total}</span>
    </li>)}</ul>
    <dl>
      <div><dt>{t.subtotal}</dt><dd className="price">{sum.goods}</dd></div>
      <DeliveryLine t={t} {...sum.delivery} />
      <Off t={t} off={sum.off} codes={sum.codes} />
      <div className="all"><dt>{t.total}</dt><dd className="price">{sum.total}</dd></div>
      {sum.back && <><div className="cut"><dt>{t.paidBack}</dt><dd className="price">−{sum.back.paid}</dd></div><div><dt>{t.paidLeft}</dt><dd className="price">{sum.back.left}</dd></div></>}
    </dl>
    {children}
  </section></>
}

/** Delivery among the amounts. Without a price it isn't chosen yet; what the rider is paid is never called free. */
export const DeliveryLine = ({ t, name, rider, price }: { t: Where["t"] } & Summed["sum"]["delivery"]) =>
  <div><dt>{t.delivery}</dt><dd>{price === null ? <span className="soft">{t.deliveryNext}</span>
    : rider ? <>{t.toRider} <span className="soft">{t.riderApart}</span></> : <>{name && <>{name} </>}<span className="price">{price}</span></>}</dd></div>

/** What comes off, with the code that did it. Nothing when nothing does. */
export const Off = ({ t, off, codes }: { t: Where["t"] } & Pick<Summed["sum"], "off" | "codes">) =>
  off && <div className="cut"><dt>{t.discount}{codes.length > 0 && <span className="soft"> ({codes.join(", ")})</span>}</dt><dd className="price">−{off}</dd></div>

/** The box for a discount code, or the code in use with a way to take it off. `at` says which page to come back to. */
export function Code({ w, codes, at }: { w: Where; codes: string[]; at: "basket" | "pay" }) {
  const { shop, t, path } = w
  if (!shop.discountCodes) return null
  return <form className="code" method="post" action={`${path}/basket/code`}><input type="hidden" name="at" value={at} />
    {codes.length ? <><p>{t.discountCode}: <strong>{codes.join(", ")}</strong></p><button className="quiet" name="remove" value="1">{t.codeRemove}</button></>
      : <><label><span>{t.discountCode}</span><input name="code" required maxLength={64} autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="done" /></label><button className="quiet">{t.codeUse}</button></>}
  </form>
}

/** How to reach the shop's people, for a customer who has paid and sees no order. */
export function AskUs({ shop, say }: Pick<Where, "shop"> & { /** Already written when WhatsApp opens. */ say?: string }) {
  const { phone, whatsapp, email } = shop.brand
  return (phone || whatsapp || email) && <p className="row">{whatsapp && <a href={`https://wa.me/${whatsapp}${say ? `?text=${encodeURIComponent(say)}` : ""}`}>WhatsApp</a>}{phone && <a href={`tel:${phone}`}>{phone}</a>}{email && <Email to={email} />}</p>
}

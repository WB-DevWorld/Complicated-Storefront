import Link from "next/link"
import type { ReactNode } from "react"
import type { Cart, Line } from "@/lib/medusa"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"

/** What the basket, the checkout and the order page look like in every design. A design changes it through its stylesheet only. */
type Where = Pick<ReturnType<typeof place>, "shop" | "lang" | "t" | "path">

/** Where the customer is: basket, checkout, order placed. Only the basket can be gone back to, and not once it is an order. */
export function Way({ w, at }: { w: Where; at: 0 | 1 | 2 }) {
  const { t, path } = w
  return <ol className="way" aria-label={t.way}>{[t.basket, t.checkout, t.placed].map((name, i) =>
    <li key={name} aria-current={i === at ? "step" : undefined}>{i === 0 && at === 1 ? <Link href={`${path}/basket`} prefetch={false}>{name}</Link> : <span>{name}</span>}</li>)}</ol>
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

export const addressLines = (a: NonNullable<Cart["shipping_address"]>, email?: string | null) =>
  <p>{a.first_name} {a.last_name}<br />{a.address_1}{a.address_2 && <><br />{a.address_2}</>}<br />{a.city}, {a.province}<br />{a.phone}{email && <><br />{email}</>}</p>

/** The order in short, beside the forms. `children` come below the total. */
export function Summary({ w, of: c, delivery, delivered, edit, children }: {
  w: Where; of: Pick<Cart, "items" | "currency_code" | "total"> & { shipping_total: number }
  /** The name of the delivery, once it is chosen. */
  delivery?: ReactNode; delivered?: boolean; edit?: boolean; children?: ReactNode
}) {
  const { t, lang, path } = w
  const m = (n: number) => money(n, c.currency_code, lang)
  return <section className="panel sum">
    <h2>{t.yourOrder}{edit && <Link href={`${path}/basket`} prefetch={false}>{t.change}<span className="unseen"> ({t.basket})</span></Link>}</h2>
    <p className="heads" aria-hidden><span>{t.product}</span><span>{t.subtotal}</span></p>
    <ul>{c.items.map((i) => <li key={i.id}>
      <LinePicture w={w} line={i} />
      <span>{i.product_title} <span className="soft">{i.variant_title}</span><span className="soft">{i.quantity} × {m(i.unit_price)}</span></span>
      <span>{m(i.total)}</span>
    </li>)}</ul>
    <dl>
      <div><dt>{t.subtotal}</dt><dd className="price">{m(c.items.reduce((n, i) => n + i.total, 0))}</dd></div>
      <div><dt>{t.delivery}</dt><dd>{delivery && <>{delivery} </>}{delivery || delivered ? <span className="price">{m(c.shipping_total)}</span> : <span className="soft">{t.deliveryNext}</span>}</dd></div>
      <div className="all"><dt>{t.total}</dt><dd className="price">{m(c.total)}</dd></div>
    </dl>
    {children}
  </section>
}

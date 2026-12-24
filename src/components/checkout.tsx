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
    <li key={name} aria-current={i === at ? "step" : undefined} data-done={i < at || at === 2 || undefined}>
      <span className="count" aria-hidden>{i < at || at === 2 ? "✓" : i + 1}</span>{i === 0 && at === 1 ? <Link href={`${path}/basket`} prefetch={false}>{name}</Link> : <span>{name}</span>}
    </li>)}</ol>
}
/** The checkout itself has three pages. */
export const Part = ({ w, n }: { w: Where; n: 1 | 2 | 3 }) => <p className="soft part">{w.t.part} {n}/3</p>

export const LinePicture = ({ w, line }: { w: Where; line: Pick<Line, "thumbnail"> }) =>
  <Picture picture={picturesOf({ thumbnail: line.thumbnail }, null, w.shop)[0]} alt="" sizes="6rem" />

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
    <ul>{c.items.map((i) => <li key={i.id}>
      <LinePicture w={w} line={i} />
      <span>{i.quantity} × {i.product_title} <span className="soft">{i.variant_title}, {m(i.unit_price)} {t.each}</span></span>
      <span>{m(i.total)}</span>
    </li>)}</ul>
    <dl>
      <div><dt>{t.delivery}{delivery && <>: {delivery}</>}</dt><dd>{delivery || delivered ? m(c.shipping_total) : <span className="soft">{t.deliveryNext}</span>}</dd></div>
      <div className="all"><dt>{t.total}</dt><dd className="price">{m(c.total)}</dd></div>
    </dl>
    {children}
  </section>
}

import Link from "next/link"
import { Suspense } from "react"
import type { BasketFacts, Filled } from "@/commerce/basket"
import { Icon, Notice, Pending } from "@/components"
import { LineQuantity, LineRemove } from "@/components/basket/lines"
import { ShareBasket } from "@/components/basket/share"
import { Heed } from "@/components/catalogue/heed"
import { PayMarks } from "@/components/catalogue/pay-marks"
import { Products } from "@/components/catalogue/product-card"
import { SendingBasket } from "@/components/catalogue/sending"
import { Code, DeliveryLine, Off } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { Picture } from "@/media/picture"
import { Stages } from "./stages"
import { voltText } from "./text"

const MORE = 6

/** The basket as a bill on one grey panel, a line for each product, and the total on a second one. On a phone the way on stays in sight with the total in it. */
export function VoltBasket({ facts }: { facts: BasketFacts }) {
  const { w, basket, error } = facts, { t, path } = w
  return <>
    <Stages label={t.way} at={0} title={basket ? "h1" : "b"} steps={[t.basket, t.checkout, t.placed].map((name) => ({ name }))} />
    <Notice t={t} code={error} />
    {basket ? <div className="cartpage"><Bill facts={facts} basket={basket} /><Total facts={facts} basket={basket} />{basket.sending && <SendingBasket w={w} sending={basket.sending} />}</div>
      : <section className="hollow"><Icon name="basket" /><h1>{t.basketEmpty}</h1>
        <p><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link><Link className="button" href={`${path}/saved`} prefetch={false}>{t.saved}<Pending /></Link></p></section>}
    <Suspense><More facts={facts} /></Suspense>
  </>
}

function Bill({ facts: { w, update }, basket: b }: { facts: BasketFacts; basket: Filled }) {
  const { t } = w, words = { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer }
  return <section className="bill" aria-label={t.items}>
    <p className="columns" aria-hidden><span>{t.product}</span><span>{t.price}</span><span>{t.quantity}</span><span>{t.subtotal}</span></p>
    <ul>{b.lines.map((i) => {
      const line = { action: update, line: i.id, name: i.title, words }
      return <li key={i.id}>
        <LineRemove {...line} />
        <Picture picture={i.picture} alt="" sizes="6rem" />
        <div className="whatis"><h2><Link href={i.href} prefetch={false}>{i.title}</Link></h2>
          {(i.kind || i.seller !== undefined) && <p>{[i.kind, i.seller !== undefined && `${t.soldBy} ${i.seller}`].filter(Boolean).join(" · ")}</p>}
          <Heed small title={t.heed} notices={i.notices} />{i.priceless && <p className="notice">{t.noPriceNow}</p>}</div>
        <dl><div><dt>{t.price}</dt><dd>{i.each}</dd></div><div><dt>{t.quantity}</dt><dd><LineQuantity {...line} quantity={i.quantity} /></dd></div><div><dt>{t.subtotal}</dt><dd className="price">{i.total}</dd></div></dl>
      </li>
    })}</ul>
    <footer><Code w={w} codes={b.sum.codes} at="basket" />
      {b.quote && <Link className="button" href={b.quote} prefetch={false}><Icon name="file" />{t.quoteBasket}<Pending /></Link>}
      {b.share && <ShareBasket w={w} link={b.share} />}</footer>
  </section>
}

function Total({ facts: { w, next }, basket: b }: { facts: BasketFacts; basket: Filled }) {
  const { t, path } = w
  return <aside className="cartsum" aria-labelledby="cartsum">
    <h2 id="cartsum">{t.basketTotal}</h2>
    <dl><div><dt>{t.subtotal}</dt><dd>{b.sum.goods}</dd></div>
      <DeliveryLine t={t} {...b.sum.delivery} />
      <Off t={t} off={b.sum.off} codes={b.sum.codes} />
      <div className="all"><dt>{t.total}</dt><dd><strong className="price">{b.sum.total}</strong>{b.local && <small>{t.about} {b.local}</small>}</dd></div></dl>
    {b.closed ? <p className="notice" role="status">{t.paymentsClosed}</p> : <Link className="button payon" href={next} prefetch={false}><span>{t.checkout}</span><b aria-hidden>{b.sum.total}</b><Icon name="next" /></Link>}
    {(b.sold || b.told.length > 0) && <p className="small">{[b.sold, ...b.told].filter(Boolean).join(" ")}</p>}
    {!b.closed && <PayMarks w={w} label={voltText(w.lang).payments} />}
    <div className="onwards"><PageLinks w={w} of={["delivery", "returns"]} /><Link href={`${path}/products`} prefetch={false}>{t.keepShopping}<Pending /></Link></div>
  </aside>
}

/** Others of the same kind, or the newest under an empty basket. It comes after the page, and never costs it. */
async function More({ facts }: { facts: BasketFacts }) {
  const found = await facts.alike(MORE), { t } = facts.w
  return found && <section className="section"><header><h2>{facts.basket ? t.alsoLike : t.newest}</h2></header><Products list={found.products} rail {...found.selling} /></section>
}

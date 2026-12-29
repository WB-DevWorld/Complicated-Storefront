import Link from "next/link"
import { Suspense } from "react"
import type { BasketFacts, Filled } from "@/commerce/basket"
import { Icon, Notice, Pending } from "@/components"
import { LineQuantity, LineRemove } from "@/components/basket/lines"
import { ShareBasket } from "@/components/basket/share"
import { Heed } from "@/components/catalogue/heed"
import { Products } from "@/components/catalogue/product-card"
import { SendingBasket } from "@/components/catalogue/sending"
import { Code, DeliveryLine, Off } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { Picture } from "@/media/picture"
import { Steps } from "./steps"

const MORE = 6

/** The basket: a ruled table of what is in it, and beside it a narrow column with what it comes to. Thin lines and no boxes. */
export function ClayBasket({ facts }: { facts: BasketFacts }) {
  const { w, basket, error } = facts
  return <>
    <Steps w={w} at={0} title={Boolean(basket)} />
    <Notice t={w.t} code={error} />
    {basket ? <Full facts={facts} basket={basket} /> : <Empty w={w} />}
    <Suspense><More facts={facts} /></Suspense>
  </>
}

function Empty({ w: { t, path } }: { w: BasketFacts["w"] }) {
  return <section className="nothing"><Icon name="basket" /><h1>{t.basketEmpty}</h1>
    <p><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></p></section>
}

/** The roles are written out because a phone lays the cells out anew, and a browser then forgets that it is a table. */
function Table({ facts: { w: { t }, update }, lines }: { facts: BasketFacts; lines: Filled["lines"] }) {
  const line = (id: string, name: string) => ({ action: update, line: id, name, words: { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer } })
  return <table className="inbasket" role="table" aria-label={t.items}>
    <thead role="rowgroup"><tr role="row">{[t.product, t.price, t.quantity, t.subtotal].map((x) => <th key={x} role="columnheader" scope="col">{x}</th>)}<th role="columnheader" scope="col"><span className="unseen">{t.remove}</span></th></tr></thead>
    <tbody role="rowgroup">{lines.map((i) => <tr key={i.id} role="row">
      <td role="cell"><div className="thing">
        <Link href={i.href} tabIndex={-1} aria-hidden="true" prefetch={false}><Picture picture={i.picture} alt="" sizes="8rem" /></Link>
        <div><h2><Link href={i.href} prefetch={false}>{i.title}</Link></h2>
          {i.kind && <p>{i.kind}</p>}{i.seller !== undefined && <p>{t.soldBy} {i.seller}</p>}
          <Heed small title={t.heed} notices={i.notices} />{i.priceless && <p className="notice">{t.noPriceNow}</p>}</div>
      </div></td>
      <td role="cell" className="apiece">{i.each}</td>
      <td role="cell" className="howmany"><LineQuantity {...line(i.id, i.title)} quantity={i.quantity} /></td>
      <td role="cell" className="price">{i.total}</td>
      <td role="cell" className="away"><LineRemove {...line(i.id, i.title)} /></td>
    </tr>)}</tbody>
  </table>
}

function Full({ facts, basket: b }: { facts: BasketFacts; basket: Filled }) {
  const { w, next } = facts, { t, path } = w
  return <>
    {/* On a phone the way on is far below a long basket, so the first screen has it too. */}
    {!b.closed && <p className="atonce"><span>{t.total} <strong className="price">{b.sum.total}</strong></span><Link href={next} prefetch={false}>{t.checkout}<Icon name="next" /></Link></p>}
    <div className="tobuy">
      <div><Table facts={facts} lines={b.lines} />
        <div className="besides"><Code w={w} codes={b.sum.codes} at="basket" />
          {(b.share || b.quote) && <div>{b.share && <ShareBasket w={w} link={b.share} />}{b.quote && <p className="send-on"><Link href={b.quote} prefetch={false}>{t.quoteBasket}<Pending /></Link></p>}</div>}</div>
      </div>
      <aside className="reckon" aria-labelledby="reckon"><h2 id="reckon">{t.basketTotal}</h2>
        <dl><div><dt>{t.subtotal}</dt><dd>{b.sum.goods}</dd></div>
          <DeliveryLine t={t} {...b.sum.delivery} />
          <Off t={t} off={b.sum.off} codes={b.sum.codes} />
          <div className="all"><dt>{t.total}</dt><dd><span className="price">{b.sum.total}</span>{b.local && <small>{t.about} {b.local}</small>}</dd></div></dl>
        {b.closed ? <p className="notice" role="status">{t.paymentsClosed}</p> : <Link className="button" href={next} prefetch={false}>{t.checkout}<Pending /></Link>}
        {b.sold && <p>{b.sold}</p>}
        {b.told.length > 0 && <p>{b.told.join(" ")}</p>}
        {b.sending && <SendingBasket w={w} sending={b.sending} />}
        <PageLinks w={w} of={["delivery", "returns"]} />
        <p><Link href={`${path}/products`} prefetch={false}>{t.keepShopping}<Pending /></Link></p>
      </aside>
    </div>
  </>
}

async function More({ facts }: { facts: BasketFacts }) {
  const found = await facts.alike(MORE), { t } = facts.w
  return found && <section className="section"><header><h2>{facts.basket ? t.alsoLike : t.newest}</h2></header><Products list={found.products} rail {...found.selling} /></section>
}

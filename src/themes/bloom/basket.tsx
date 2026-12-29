import Link from "next/link"
import { Suspense } from "react"
import type { BasketFacts, Filled } from "@/commerce/basket"
import { Icon, Notice, Pending } from "@/components"
import { LineQuantity, LineRemove } from "@/components/basket/lines"
import { ShareBasket } from "@/components/basket/share"
import { Heed } from "@/components/catalogue/heed"
import { Products } from "@/components/catalogue/product-card"
import { SendingBasket } from "@/components/catalogue/sending"
import { Code, DeliveryLine, Off, Way } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { Picture } from "@/media/picture"
import { bloomText } from "./text"

/** As many as fit in one row on a wide screen. */
const MORE = 6

/** The basket: the goods as a table in a white card with the discount code under it, the total in a card beside it, and the ways of delivery in a third. */
export function BloomBasket({ facts }: { facts: BasketFacts }) {
  const { w, basket, error } = facts, { t, path } = w
  return <>
    <Way w={w} at={0} />
    <Notice t={t} code={error} />
    {basket ? <Trolley facts={facts} basket={basket} /> : <section className="nothing">
      <Icon name="basket" /><h1>{t.basketEmpty}</h1><p>{bloomText(w.lang).lookAround}</p>
      <p><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link></p>
    </section>}
    <Suspense><Alike facts={facts} /></Suspense>
  </>
}

function Trolley({ facts: { w, update, next }, basket: b }: { facts: BasketFacts; basket: Filled }) {
  const { t, path } = w
  return <div className="trolley">
    <section className="panel" aria-labelledby="goods">
      <h1 id="goods">{t.basket}</h1>
      <Goods t={t} lines={b.lines} update={update} />
      <div className="after">
        <Code w={w} codes={b.sum.codes} at="basket" />
        {b.quote && <Link className="button quiet" href={b.quote} prefetch={false}>{t.quoteBasket}<Pending /></Link>}
      </div>
      {b.share && <ShareBasket w={w} link={b.share} />}
    </section>
    <section className="panel owed" aria-labelledby="owed">
      <h2 id="owed">{t.basketTotal}</h2>
      <dl>
        <div><dt>{t.subtotal}</dt><dd>{b.sum.goods}</dd></div>
        <DeliveryLine t={t} {...b.sum.delivery} />
        <Off t={t} off={b.sum.off} codes={b.sum.codes} />
        <div className="all"><dt>{t.total}</dt><dd><span className="price">{b.sum.total}</span>{b.local && <small>{t.about} {b.local}</small>}</dd></div>
      </dl>
      {b.closed ? <p className="notice" role="status">{t.paymentsClosed}</p> : <Link className="button" href={next} prefetch={false}>{t.checkout}</Link>}
      {b.sold && <p>{b.sold}</p>}
      {b.told.length > 0 && <p>{b.told.join(" ")}</p>}
      <p><Link href={`${path}/products`} prefetch={false}>{t.keepShopping}</Link></p>
      <PageLinks w={w} of={["delivery", "returns"]} />
    </section>
    {b.sending && <div className="panel brought"><SendingBasket w={w} sending={b.sending} /></div>}
  </div>
}

/** What is in the basket, one row each. On a phone a row becomes a small card. */
function Goods({ t, lines, update }: { t: BasketFacts["w"]["t"]; lines: Filled["lines"]; update: string }) {
  const words = { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer }
  return <table>
    <caption className="unseen">{t.items}</caption>
    <thead><tr><td colSpan={2} /><th scope="col">{t.product}</th><th scope="col">{t.price}</th><th scope="col">{t.quantity}</th><th scope="col">{t.subtotal}</th></tr></thead>
    <tbody>{lines.map((i) => <tr key={i.id}>
      <td><LineRemove action={update} line={i.id} name={i.title} words={words} /></td>
      <td><Picture picture={i.picture} alt="" sizes="5rem" /></td>
      <th scope="row"><Link href={i.href} prefetch={false}>{i.title}</Link>
        {i.kind && <p>{i.kind}</p>}{i.seller !== undefined && <p>{t.soldBy} {i.seller}</p>}
        <Heed small title={t.heed} notices={i.notices} />{i.priceless && <p className="notice">{t.noPriceNow}</p>}</th>
      <td>{i.each}</td>
      <td><LineQuantity action={update} line={i.id} name={i.title} words={words} quantity={i.quantity} /></td>
      <td><span className="price">{i.total}</span></td>
    </tr>)}</tbody>
  </table>
}

async function Alike({ facts }: { facts: BasketFacts }) {
  const found = await facts.alike(MORE), { t } = facts.w
  return found && <section className="section"><h2>{facts.basket ? t.alsoLike : t.newest}</h2><Products list={found.products} rail {...found.selling} /></section>
}

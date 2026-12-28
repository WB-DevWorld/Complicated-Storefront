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
import { Mark } from "./marks"
import { atlasText } from "./text"
import { Trail } from "./trail"

const MORE = 8

/** The basket: every product on a card of its own, and beside them the total, how to pay and what delivery costs. On a phone the total and the way on stay in sight. */
export function AtlasBasket({ facts }: { facts: BasketFacts }) {
  const { w, basket, error } = facts, { t } = w
  return <div className="cart-page">
    <Trail w={w} at={0} />
    <Notice t={t} code={error} />
    {basket ? <Full facts={facts} basket={basket} /> : <Empty w={w} />}
    <Suspense><More facts={facts} /></Suspense>
  </div>
}

function Empty({ w: { t, path, lang } }: { w: BasketFacts["w"] }) {
  return <section className="atlas-card bare"><span className="dot"><Mark name="cart" /></span><h1>{t.basketEmpty}</h1><p>{atlasText(lang).lookAround}</p>
    <p className="row"><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link><Link className="button quiet" href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}<Pending /></Link></p></section>
}

function Full({ facts: { w, update, next }, basket: b }: { facts: BasketFacts; basket: Filled }) {
  const { t, path, lang } = w, words = atlasText(lang), pieces = b.lines.reduce((n, i) => n + i.quantity, 0)
  const line = (id: string, name: string) => ({ action: update, line: id, name, words: { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer } })
  return <>
    <header className="cart-head"><h1>{t.basket}</h1><p>{words.products(pieces)}</p><Link href={`${path}/products`} prefetch={false}>{t.keepShopping}<Icon name="next" /><Pending /></Link></header>
    <div className="cart">
      <div className="cart-lines">
        <ul aria-label={t.items}>{b.lines.map((i) => <li key={i.id} className="cart-line">
          <Link href={i.href} tabIndex={-1} aria-hidden="true" prefetch={false}><Picture picture={i.picture} alt="" sizes="7rem" /></Link>
          <div className="what"><h2><Link href={i.href} prefetch={false}>{i.title}</Link></h2>{i.kind && <p>{i.kind}</p>}{i.seller !== undefined && <p>{t.soldBy} {i.seller}</p>}
            <Heed small title={t.heed} notices={i.notices} />{i.priceless && <p className="notice">{t.noPriceNow}</p>}</div>
          <LineQuantity {...line(i.id, i.title)} quantity={i.quantity} />
          <p className="worth"><span className="unseen">{t.subtotal}: </span><strong className="price">{i.total}</strong><small>{i.each} {words.each}</small></p>
          <LineRemove {...line(i.id, i.title)} />
        </li>)}</ul>
        {(b.share || b.quote) && <div className="cart-ways">
          {b.share && <ShareBasket w={w} link={b.share} />}
          {b.quote && <p><Link className="button quiet" href={b.quote} prefetch={false}><Icon name="file" />{t.quoteBasket}<Pending /></Link></p>}
        </div>}
      </div>
      <div className="cart-side">
        <section className="atlas-card tally" aria-labelledby="tally"><h2 id="tally">{t.basketTotal}</h2>
          <dl><div><dt>{t.subtotal}</dt><dd>{b.sum.goods}</dd></div>
            <DeliveryLine t={t} {...b.sum.delivery} />
            <Off t={t} off={b.sum.off} codes={b.sum.codes} />
            <div className="all"><dt>{t.total}</dt><dd className="price">{b.sum.total}{b.local && <small>{t.about} {b.local}</small>}</dd></div></dl>
          <Code w={w} codes={b.sum.codes} at="basket" />
          {b.closed ? <p className="notice" role="status">{t.paymentsClosed}</p>
            : <p className="goon"><span aria-hidden><small>{t.total}</small><b>{b.sum.total}</b></span><Link className="button" href={next} prefetch={false}>{t.checkout}<Mark name="arrow" /></Link></p>}
          {b.sum.delivery.price === null && !b.closed && <p className="soft">{words.notYet}</p>}
          {b.sold && <p className="soft">{b.sold}</p>}
          {b.told.length > 0 && <p className="soft">{b.told.join(" ")}</p>}
          <PayMarks w={w} label={words.payments} />
        </section>
        {b.sending && <div className="atlas-card"><SendingBasket w={w} sending={b.sending} /></div>}
        <PageLinks w={w} of={["delivery", "returns"]} />
      </div>
    </div>
  </>
}

async function More({ facts }: { facts: BasketFacts }) {
  const found = await facts.alike(MORE), { t } = facts.w
  return found && <section className="section"><header><h2>{facts.basket ? t.alsoLike : t.newest}</h2></header><Products list={found.products} rail {...found.selling} /></section>
}

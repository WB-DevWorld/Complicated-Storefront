import Link from "next/link"
import { Suspense } from "react"
import type { BasketFacts, Filled } from "@/commerce/basket"
import { Icon, Notice, Pending } from "@/components"
import { LineQuantity, LineRemove } from "@/components/basket/lines"
import { ShareBasket } from "@/components/basket/share"
import { Heed } from "@/components/catalogue/heed"
import { PayMarks } from "@/components/catalogue/pay-marks"
import { SendingBasket } from "@/components/catalogue/sending"
import { Code, DeliveryLine, Off } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { Picture } from "@/media/picture"
import { Pieces } from "./card"
import { Steps } from "./steps"
import { studioText } from "./text"

const MORE = 5

/** The basket: the same band as on a list, large pictures on soft colours, and the total on a card that stays in sight. */
export function StudioBasket({ facts }: { facts: BasketFacts }) {
  const { w, basket, error } = facts, { t, lang } = w, first = basket?.lines.find((i) => i.picture)
  return <>
    <header className="band low"><div className="wrap">
      <div><Steps w={w} at={0} /><h1>{t.basket}</h1>{basket && <p>{studioText(lang).pieces(basket.lines.reduce((n, i) => n + i.quantity, 0))}</p>}</div>
      {first && <span className="blob"><Picture picture={first.picture} alt="" sizes="(min-width: 900px) 12rem, 6rem" /></span>}
    </div></header>
    <Notice t={t} code={error} />
    {basket ? <Full facts={facts} basket={basket} /> : <Empty w={w} />}
    <Suspense><More facts={facts} /></Suspense>
  </>
}

function Empty({ w: { t, path, lang } }: { w: BasketFacts["w"] }) {
  return <section className="lostpage hollow"><span className="blob"><Icon name="basket" /></span><h2>{t.basketEmpty}</h2><p>{studioText(lang).fillIt}</p>
    <p className="row"><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link><Link className="button quiet" href={`${path}/saved`} prefetch={false}><Icon name="heart" />{t.saved}<Pending /></Link></p></section>
}

function Full({ facts: { w, update, next }, basket: b }: { facts: BasketFacts; basket: Filled }) {
  const { t, path, lang } = w, words = studioText(lang)
  const line = (id: string, name: string) => ({ action: update, line: id, name, words: { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer } })
  return <div className="bagpage">
    <ul className="tote" aria-label={t.items}>{b.lines.map((i) => <li key={i.id}>
      <Link href={i.href} tabIndex={-1} aria-hidden="true" prefetch={false}><Picture picture={i.picture} alt="" sizes="(min-width: 640px) 9rem, 6rem" /></Link>
      <h2><Link href={i.href} prefetch={false}>{i.title}</Link></h2>
      <div className="about">
        {i.kind && <p>{i.kind}</p>}{i.seller !== undefined && <p>{t.soldBy} {i.seller}</p>}<p>{i.each} {words.each}</p>
        <Heed small title={t.heed} notices={i.notices} />{i.priceless && <p className="notice">{t.noPriceNow}</p>}
      </div>
      <LineQuantity {...line(i.id, i.title)} quantity={i.quantity} />
      <p className="price"><span className="unseen">{t.subtotal}: </span>{i.total}</p>
      <LineRemove {...line(i.id, i.title)} />
    </li>)}</ul>
    <section className="reckon" aria-labelledby="reckon"><h2 id="reckon">{t.basketTotal}</h2>
      <dl><div><dt>{t.subtotal}</dt><dd>{b.sum.goods}</dd></div>
        <DeliveryLine t={t} {...b.sum.delivery} />
        <Off t={t} off={b.sum.off} codes={b.sum.codes} />
        <div className="all"><dt>{t.total}</dt><dd><strong className="price">{b.sum.total}</strong>{b.local && <small>{t.about} {b.local}</small>}</dd></div></dl>
      <Code w={w} codes={b.sum.codes} at="basket" />
      {b.closed ? <p className="notice" role="status">{t.paymentsClosed}</p>
        : <p className="settle"><span aria-hidden><small>{t.total}</small><b>{b.sum.total}</b></span><Link className="button" href={next} prefetch={false}>{t.checkout}<Icon name="next" /></Link></p>}
      {!b.closed && <PayMarks w={w} label={words.payWith} />}
      {b.sold && <p>{b.sold}</p>}
      {b.told.length > 0 && <p>{b.told.join(" ")}</p>}
      <PageLinks w={w} of={["delivery", "returns"]} />
    </section>
    <div className="besides">
      <p className="row"><Link className="button quiet" href={`${path}/products`} prefetch={false}>{t.keepShopping}<Pending /></Link>
        {b.quote && <Link className="button quiet" href={b.quote} prefetch={false}><Icon name="file" />{t.quoteBasket}<Pending /></Link>}</p>
      {b.share && <ShareBasket w={w} link={b.share} />}
      {b.sending && <SendingBasket w={w} sending={b.sending} />}
    </div>
  </div>
}

async function More({ facts }: { facts: BasketFacts }) {
  const found = await facts.alike(MORE), { t } = facts.w
  return found && <section className="section"><header><h2>{facts.basket ? t.alsoLike : t.newest}</h2></header><Pieces list={found.products} selling={found.selling} rail /></section>
}

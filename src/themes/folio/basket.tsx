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
import { Breadcrumbs } from "@/seo/structured"
import { folioText } from "./text"

const MORE = 8

/** The basket, as two ruled columns: the covers with others of their kind below them, and what it all comes to. On a phone the way on stays at the thumb. */
export function FolioBasket({ facts }: { facts: BasketFacts }) {
  const { w, basket, error } = facts, { t } = w
  return <>
    <Breadcrumbs where={w} items={[{ name: t.basket, tail: "/basket" }]} />
    <h1>{basket ? t.basket : t.basketEmpty}</h1>
    <Notice t={t} code={error} />
    {basket ? <div className="ledger"><Volumes facts={facts} basket={basket} /><Reckoning facts={facts} basket={basket} /><Kindred facts={facts} /></div>
      : <><Unwritten facts={facts} /><Kindred facts={facts} /></>}
  </>
}

/** Nothing in it: a book whose cover has no words yet, and where to begin. */
function Unwritten({ facts: { w: { t, path, lang } } }: { facts: BasketFacts }) {
  return <section className="unfound">
    <div className="blank" aria-hidden><span /></div>
    <div><p>{folioText(lang).unwritten}</p><p className="row"><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}<Pending /></Link><Link className="button quiet" href={`${path}/saved`} prefetch={false}>{t.saved}<Pending /></Link></p></div>
  </section>
}

function Volumes({ facts: { w, update }, basket: b }: { facts: BasketFacts; basket: Filled }) {
  const { t, lang } = w, words = folioText(lang)
  const change = (id: string, name: string) => ({ action: update, line: id, name, words: { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer } })
  return <section className="volumes" aria-label={t.items}>
    <p className="runner"><span>{words.pieces(b.lines.reduce((n, i) => n + i.quantity, 0))}</span><span aria-hidden>{t.subtotal}</span></p>
    <ol>{b.lines.map((i) => <li key={i.id}>
      <Link className="cover" href={i.href} tabIndex={-1} aria-hidden prefetch={false}><Picture picture={i.picture} alt="" sizes="6rem" /></Link>
      <div>
        <h2><Link href={i.href} prefetch={false}>{i.title}</Link></h2>
        {(i.kind || i.seller !== undefined) && <p className="soft">{i.kind}{i.kind && i.seller !== undefined && " · "}{i.seller !== undefined && `${t.soldBy} ${i.seller}`}</p>}
        <p className="price">{i.each}</p>
        <Heed small title={t.heed} notices={i.notices} />
        {i.priceless && <p className="notice">{t.noPriceNow}</p>}
        <div className="hands"><LineQuantity {...change(i.id, i.title)} quantity={i.quantity} /><LineRemove {...change(i.id, i.title)} /></div>
      </div>
      <p className="price"><span className="unseen">{t.subtotal}: </span>{i.total}</p>
    </li>)}</ol>
    {(b.share || b.quote) && <div className="margins">
      {b.share && <ShareBasket w={w} link={b.share} />}
      {b.quote && <Link href={b.quote} prefetch={false}>{t.quoteBasket}<Icon name="next" /><Pending /></Link>}
    </div>}
  </section>
}

function Reckoning({ facts: { w, next, error }, basket: b }: { facts: BasketFacts; basket: Filled }) {
  const { t, shop } = w, { sum } = b
  return <aside className="reckoning" aria-labelledby="reckoning">
    <h2 id="reckoning">{t.basketTotal}</h2>
    {shop.discountCodes && <details className="has-code" open={sum.codes.length > 0 || Boolean(error?.startsWith("code"))}><summary>{t.discountCode}<Icon name="next" /></summary><Code w={w} codes={sum.codes} at="basket" /></details>}
    <dl>
      <div><dt>{t.subtotal}</dt><dd>{sum.goods}</dd></div>
      <DeliveryLine t={t} {...sum.delivery} />
      <Off t={t} off={sum.off} codes={sum.codes} />
      <div className="all"><dt>{t.total}</dt><dd className="price">{sum.total}{b.local && <small>{t.about} {b.local}</small>}</dd></div>
    </dl>
    {b.closed ? <p className="notice" role="status">{t.paymentsClosed}</p>
      : <p className="forth"><Link className="button" href={next} prefetch={false}>{t.checkout}<b aria-hidden>{sum.total}</b><Pending /></Link></p>}
    {(b.sold || b.told.length > 0) && <div className="soft">{b.sold && <p>{b.sold}</p>}{b.told.map((line) => <p key={line}>{line}</p>)}</div>}
    {b.sending && <SendingBasket w={w} sending={b.sending} />}
    <PageLinks w={w} of={["delivery", "returns"]} />
  </aside>
}

/** Others of the same kind, under the covers. It never keeps the basket waiting. */
const Kindred = ({ facts }: { facts: BasketFacts }) => <Suspense><Others facts={facts} /></Suspense>
async function Others({ facts }: { facts: BasketFacts }) {
  const found = await facts.alike(MORE), { t } = facts.w
  return found && <section className={facts.basket ? "by" : "section"}><header><h2>{facts.basket ? t.alsoLike : t.newest}</h2></header><Products list={found.products} rail {...found.selling} /></section>
}

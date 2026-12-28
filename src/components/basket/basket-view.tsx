import Link from "next/link"
import { Suspense } from "react"
import type { BasketFacts } from "@/commerce/basket"
import { Icon, Notice } from "@/components"
import { Heed } from "@/components/catalogue/heed"
import { Products } from "@/components/catalogue/product-card"
import { SendingBasket } from "@/components/catalogue/sending"
import { Code, DeliveryLine, Off, Way } from "@/components/checkout"
import { PageLinks } from "@/components/page-links"
import { Picture } from "@/media/picture"
import { LineQuantity, LineRemove } from "./lines"
import { ShareBasket } from "./share"

/** As many as fit in one row on a wide screen. */
const MORE = 6
/** The usual basket page, for every design whose theme doesn't draw its own. */
export function BasketView({ facts: x }: { facts: BasketFacts }) {
  const { w, basket: b } = x, { t, path } = w, notice = <Notice t={t} code={x.error} />, more = <Suspense><AlsoLike facts={x} /></Suspense>
  if (!b) return <><Way w={w} at={0} />{notice}<div className="nothing"><Icon name="basket" /><h1>{t.basketEmpty}</h1><p><Link className="button" href={path}>{t.keepShopping}</Link></p></div>
    {more}</>
  const line = (id: string, name: string) => ({ action: x.update, line: id, name, words: { quantity: t.quantity, fewer: t.fewer, more: t.more, update: t.update, remove: t.remove, failed: t.e_no_answer } })
  return <>
    <Way w={w} at={0} />
    <h1 className="unseen">{t.basket}</h1>{notice}
    <div className="till">
      <section className="panel bag" aria-label={t.items}>
        <p className="heads" aria-hidden><span>{t.product}</span><span>{t.price}</span><span>{t.quantity}</span><span>{t.subtotal}</span></p>
        <ul>{b.lines.map((i) => <li key={i.id}>
          <LineRemove {...line(i.id, i.title)} />
          <Picture picture={i.picture} alt="" sizes="6rem" />
          <div className="what"><h2><Link href={i.href}>{i.title}</Link></h2>{i.kind && <p className="soft">{i.kind}</p>}{i.seller !== undefined && <p className="soft">{t.soldBy} {i.seller}</p>}<Heed small title={t.heed} notices={i.notices} />{i.priceless && <p className="notice">{t.noPriceNow}</p>}</div>
          <p><span className="label">{t.price}</span>{i.each}</p>
          <div><span className="label" aria-hidden>{t.quantity}</span><LineQuantity {...line(i.id, i.title)} quantity={i.quantity} /></div>
          <p><span className="label">{t.subtotal}</span><span className="price">{i.total}</span></p>
        </li>)}</ul>
        <Code w={w} codes={b.sum.codes} at="basket" />
        {b.share && <ShareBasket w={w} link={b.share} />}
        {b.quote && <p className="send-on"><Link href={b.quote} prefetch={false}>{t.quoteBasket}</Link></p>}
      </section>
      <section className="panel sum"><h2>{t.basketTotal}</h2>
        <dl><div><dt>{t.subtotal}</dt><dd>{b.sum.goods}</dd></div>
          <DeliveryLine t={t} {...b.sum.delivery} />
          <Off t={t} off={b.sum.off} codes={b.sum.codes} />
          <div className="all"><dt>{t.total}</dt><dd className="price">{b.sum.total}</dd></div></dl>
        {b.local && <p className="soft">{t.about} {b.local}</p>}
        {b.sold && <p className="soft">{b.sold}</p>}
        {b.told.length > 0 && <p className="soft">{b.told.join(" ")}</p>}
        {b.closed ? <p className="notice" role="status">{t.paymentsClosed}</p> : <p><Link className="button" href={x.next} prefetch={false}>{t.checkout}</Link></p>}<p><Link href={path}>{t.keepShopping}</Link></p>
        {b.sending && <SendingBasket w={w} sending={b.sending} />}
        <PageLinks w={w} of={["delivery", "returns"]} />
      </section>
    </div>
    {more}
  </>
}

async function AlsoLike({ facts: x }: { facts: BasketFacts }) {
  const found = await x.alike(MORE), { t } = x.w
  return found && <section className="section"><h2>{x.basket ? t.alsoLike : t.newest}</h2><Products list={found.products} rail {...found.selling} /></section>
}

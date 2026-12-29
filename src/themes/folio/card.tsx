import Link from "next/link"
import { type CardFacts, cardsOf, type Selling } from "@/commerce/card"
import { Icon, Pending } from "@/components"
import { Arrows } from "@/components/arrows"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { AddOrChoose } from "@/components/catalogue/product-card"
import { Swatch } from "@/components/catalogue/swatch"
import { Stars } from "@/components/reviews"
import type { Product } from "@/lib/medusa"
import { Picture } from "@/media/picture"

const DOTS = 5, SIZES = "(min-width: 640px) 15rem, 50vw"

/**
 * A product as a cover on a shelf. On the cover stand only its stars and what a shopper must know before a closer look:
 * sold out, cheaper, used. The words are one slip of paper. Under the mouse it lies over the cover's foot, elsewhere it
 * stands under the cover. Only the name is a link, and its area is the whole card.
 */
function Cover({ x, first, w }: { x: CardFacts; first?: boolean; w: Selling["w"] }) {
  const { shop, path, lang, t } = w, { title, price, colours } = x
  const dots = colours.plain.length > 1 ? colours.plain.slice(0, DOTS) : [], rest = colours.all.length - dots.length
  return <li className="card tome">
    <figure><Picture picture={x.pictures[0]} alt="" sizes={SIZES} priority={first} />
      <Stars shop={shop} product={x.id} t={t} lang={lang} />
      {(x.gone || price?.percent || x.condition) && <figcaption>{x.gone && <b>{t.outOfStock}</b>}{price?.percent && <b>−{price.percent}%</b>}{x.condition && <b className="state">{x.condition}</b>}</figcaption>}
    </figure>
    <div className="slip">
      <h3><Link href={x.href} prefetch={false}>{title}<Pending /></Link></h3>
      {x.maker && <p className="hand">{x.maker}</p>}
      {dots.length > 0 && <p className="dots">{dots.map((c) => <Swatch key={c} value={c} />)}{rest > 0 && <span aria-hidden>+{rest}</span>}<span className="unseen">{colours.all.length} {t.colours}</span></p>}
      {price ? <p>{price.from && <small>{t.from} </small>}{price.was && <s><span className="unseen">{t.priceBefore}: </span>{price.was}</s>} <strong className="price">{price.now}</strong>{price.unit && <small>{` /\u00a0${price.unit}`}</small>}</p> : <p><small>{t.noPrice}</small></p>}
      {(price?.yours || price?.local || price?.step) && <ul>{price.yours && <li>{t.yourPrice}</li>}{price.local && <li>{t.about} {price.local}</li>}{price.step && <li>{price.step.price} {t.bulkFrom} {price.step.pieces}</li>}</ul>}
      <AddOrChoose p={x.product} kinds={x.kinds} title={title} w={w} />
    </div>
    <span className="peek"><Keep small shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} /><a href={x.page} data-quick="" aria-label={`${t.quickView}: ${title}`}><Icon name="eye" /></a></span>
  </li>
}

/** Products in a ruled grid of covers, or in a row that slides. `first` marks the picture most likely to be the largest on a phone's first screen. */
export async function Covers({ list, versions, rail, first, ...selling }: Selling & { list: Product[]; /** The version to show and open, by the product's id, where a filter means one. */ versions?: Map<string, string>; rail?: boolean; first?: boolean }) {
  const cards = await cardsOf(list, selling, versions), { t } = selling.w
  return <><ul className={rail ? "grid rail slide" : "grid"}>{cards.map((x, i) => <Cover key={x.id} x={x} first={first && i === 0} w={selling.w} />)}</ul>{rail && <Arrows words={{ prev: t.prev, next: t.nextPage }} />}</>
}

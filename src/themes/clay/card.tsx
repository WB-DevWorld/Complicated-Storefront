import Link from "next/link"
import { type CardFacts, cardsOf, type Selling } from "@/commerce/card"
import { Icon, Pending } from "@/components"
import { Arrows } from "@/components/arrows"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { AddOrChoose, type ProductsProps } from "@/components/catalogue/product-card"
import { Swatch } from "@/components/catalogue/swatch"
import { Stars } from "@/components/reviews"
import { Picture } from "@/media/picture"

const DOTS = 5, SIZES = "(min-width: 1200px) 17rem, (min-width: 640px) 28vw, 44vw"

/** Products on plates: the name above the goods, what they cost at the foot, and what can be done as one handle at the corner. A row slides, with arrows on a wide screen. */
export async function Plates({ list, versions, rail, first, w, currency, rates }: ProductsProps) {
  const cards = await cardsOf(list, { w, currency, rates }, versions)
  return <><ul className={rail ? "grid plates rail slide" : "grid plates"}>{cards.map((x, i) => <Plate key={x.id} x={x} first={first && i === 0} w={w} />)}</ul>
    {rail && <Arrows words={{ prev: w.t.prev, next: w.t.nextPage }} />}</>
}

/** The name is the link, and covers the plate (clay.css), so that a screen reader hears a name and not the whole plate. */
function Plate({ x, first, w }: { x: CardFacts; first?: boolean; w: Selling["w"] }) {
  const { shop, path, lang, t } = w, { title, price, colours } = x, [picture, other] = x.pictures, line = x.kind ?? x.maker, dots = colours.plain.slice(0, DOTS)
  return <li className="card plate">
    <hgroup><h3><Link href={x.href} prefetch={false}>{title}<Pending /></Link></h3>{line && <p>{line}</p>}</hgroup>
    <figure className="pics"><Picture picture={picture} alt="" sizes={SIZES} priority={first} />{other && <Picture picture={other} alt="" sizes={SIZES} />}</figure>
    <div className="base">
      <Stars shop={shop} product={x.id} t={t} lang={lang} />
      {dots.length > 1 && <p className="dots">{dots.map((c) => <Swatch key={c} value={c} />)}{colours.all.length > dots.length && <small aria-hidden>+{colours.all.length - dots.length}</small>}<span className="unseen">{colours.all.length} {t.colours}</span></p>}
      <Cost price={price} condition={x.condition} t={t} />
    </div>
    {x.gone ? <strong className="mark none">{t.outOfStock}</strong> : price?.percent && <strong className="mark">−{price.percent}%</strong>}
    <div className="handle"><AddOrChoose p={x.product} kinds={x.kinds} title={title} w={w} />
      <div className="peek"><a href={x.page} data-quick="" aria-label={`${t.quickView}: ${title}`}><Icon name="eye" /></a><Keep small shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} /></div></div>
  </li>
}

/** The price, and under it a line for each thing somebody has to know about it. */
function Cost({ price, condition, t }: Pick<CardFacts, "price" | "condition"> & { t: Selling["w"]["t"] }) {
  const lines = [condition && <b className="state">{condition}</b>, ...(price ? [price.yours && t.yourPrice, price.local && `${t.about} ${price.local}`, price.step && `${price.step.price} ${t.bulkFrom} ${price.step.pieces}`] : [])].filter(Boolean)
  return <div className="cost">
    {price ? <p>{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}{price.from && <small>{t.from} </small>}<b className="price">{price.now}</b>{price.unit && <small className="unit">{` /\u00a0${price.unit}`}</small>}</p> : <p>{t.noPrice}</p>}
    {lines.length > 0 && <ul>{lines.map((x, i) => <li key={i}>{x}</li>)}</ul>}
  </div>
}

import Link from "next/link"
import { type CardFacts, cardsOf, type Selling } from "@/commerce/card"
import { Icon, Pending } from "@/components"
import { Arrows } from "@/components/arrows"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { AddOrChoose, type ProductsProps } from "@/components/catalogue/product-card"
import { isColour, Swatch } from "@/components/catalogue/swatch"
import { Stars } from "@/components/reviews"
import { Picture } from "@/media/picture"
import { worthSaying } from "./glance"

const DOTS = 4, SPECS = 3

/**
 * A product as a line of a price list would have it: its picture, what it is, its name, its first specifications in a small
 * table, and at the foot the price. The button stands on the picture's corner, where it has room whatever the price is. Only the name is a link, and its area is the whole card.
 */
function Ware({ x, first, fresh, w }: { x: CardFacts; first?: boolean; fresh?: boolean; w: Selling["w"] }) {
  const { t, path, lang, shop } = w, { price, title } = x, [picture, other] = x.pictures, sizes = "(min-width: 1200px) 17rem, (min-width: 640px) 30vw, 50vw"
  const dots = x.colours.plain.length > 1 ? x.colours.plain.slice(0, DOTS) : [], rest = x.colours.all.length - dots.length
  // Not twice what the line above the name, the dots or the label on the picture say already.
  const above = x.kind ?? x.maker, specs = worthSaying(x.specs(), [above, x.condition]).filter((s) => !(dots.length > 0 && isColour(s.name))).slice(0, SPECS)
  return <li className="card ware">
    <div className="pics"><Picture picture={picture} alt="" sizes={sizes} priority={first} />{other && <Picture picture={other} alt="" sizes={sizes} />}</div>
    {above && <small className="ofkind">{above}</small>}
    <h3><Link href={x.href} prefetch={false}>{title}<Pending /></Link></h3>
    <Stars shop={shop} product={x.id} t={t} lang={lang} />
    {specs.length > 0 && <dl>{specs.map((s, i) => <div key={i}><dt>{s.name}</dt><dd>{s.value}</dd></div>)}</dl>}
    {dots.length > 0 && <p className="dots">{dots.map((c) => <Swatch key={c} value={c} />)}{rest > 0 && <span aria-hidden>+{rest}</span>}<span className="unseen">{x.colours.all.length} {t.colours}</span></p>}
    <footer>{price ? <>
      {price.was && <s><span className="unseen">{t.priceBefore}: </span>{price.was}</s>}
      <span>{price.from && <small>{t.from} </small>}<strong className="price">{price.now}</strong>{price.unit && <small>{` /\u00a0${price.unit}`}</small>}</span>
      {price.yours && <small>{t.yourPrice}</small>}
      {price.local && <small>{t.about} {price.local}</small>}
      {price.step && <small className="bymore">{price.step.price} {t.bulkFrom} {price.step.pieces}</small>}
    </> : <small>{t.noPrice}</small>}</footer>
    <AddOrChoose p={x.product} kinds={x.kinds} title={title} w={w} />
    {(x.gone || price?.percent || x.condition || fresh) && <p className="flags">{x.gone && <b data-gone="">{t.outOfStock}</b>}{price?.percent && <b data-off="">−{price.percent}%</b>}{x.condition && <b className="state">{x.condition}</b>}{fresh && <b>{t.isNew}</b>}</p>}
    <span className="peek"><Keep small shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} /><a href={x.page} data-quick="" aria-label={`${t.quickView}: ${title}`}><Icon name="eye" /></a></span>
  </li>
}

/** Products in a grid of these cards, or in a row that slides. The shared `<Products>` draws them too (parts.tsx). In the panels "feature" and "needs" each is one small line (styles/ware.css). */
export async function Wares({ list, versions, rail, first, fresh, ...selling }: ProductsProps) {
  const cards = await cardsOf(list, selling, versions), { t } = selling.w
  return <><ul className={rail ? "grid rail slide wares" : "grid wares"}>{cards.map((x, i) => <Ware key={x.id} x={x} first={first && i === 0} fresh={fresh} w={selling.w} />)}</ul>{rail && <Arrows words={{ prev: t.prev, next: t.nextPage }} />}</>
}

import Link from "next/link"
import { type CardFacts, cardsOf } from "@/commerce/card"
import { Icon, Pending } from "@/components"
import { Arrows } from "@/components/arrows"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { AddOrChoose, type ProductsProps } from "@/components/catalogue/product-card"
import { Swatch } from "@/components/catalogue/swatch"
import { Stars } from "@/components/reviews"
import { Picture } from "@/media/picture"
import { Mark } from "./marks"

const DOTS = 5, SIZES = "(min-width: 640px) 15rem, 50vw"

/** Products as goods on a shelf: the picture, the name, the price, and a button as wide as the card. A row slides, with arrows for a mouse. */
export async function AtlasProducts({ list, versions, rail, first, fresh, ...selling }: ProductsProps) {
  const cards = await cardsOf(list, selling, versions), { w } = selling, { t } = w
  return <><ul className={rail ? "grid rail slide" : "grid"}>{cards.map((x, i) => <Boxed key={x.id} x={x} first={first && i === 0} fresh={fresh} facts={!rail} w={w} />)}</ul>
    {rail && <Arrows words={{ prev: t.prev, next: t.nextPage }} />}</>
}

/** Only the name is the link, so that is all a screen reader says of it. It reaches over the whole card (styles/card.css). */
function Boxed({ x, first, fresh, facts, w }: { x: CardFacts; first?: boolean; fresh?: boolean; /** With its first details, for a list shown in rows. */ facts: boolean; w: ProductsProps["w"] }) {
  const { shop, path, lang, t } = w, { title, price } = x, [picture, other] = x.pictures, by = x.maker ?? x.kind, known = facts ? x.specs() : []
  return <li className="card boxed">
    <div className="boxed-top">
      <span className="pics"><Picture picture={picture} alt="" sizes={SIZES} priority={first} />{other && <Picture picture={other} alt="" sizes={SIZES} />}</span>
      {(price?.percent || fresh) && <p className="boxed-signs">{price?.percent && <b>−{price.percent}%</b>}{fresh && <i>{t.isNew}</i>}</p>}
    </div>
    <div className="boxed-words">
      <h3><Link href={x.href} prefetch={false}>{title}<Pending /></Link></h3>
      {(by || x.gone || x.inStock) && <p className="boxed-by">{by && <span>{by}</span>}{x.gone ? <span className="no">{t.outOfStock}</span> : x.inStock && <span className="yes"><Mark name="check" />{t.inStock}</span>}</p>}
      <Stars shop={shop} product={x.id} t={t} lang={lang} />
      <Colours colours={x.colours} word={t.colours} />
      <Price x={x} t={t} />
    </div>
    <div className="peek"><Keep small shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} /><a href={x.page} data-quick="" aria-label={`${t.quickView}: ${title}`}><Icon name="eye" /></a></div>
    {known.length > 0 && <dl className="boxed-facts">{known.map((k, i) => <div key={i}><dt>{k.name}</dt><dd>{k.value}</dd></div>)}</dl>}
    <AddOrChoose p={x.product} kinds={x.kinds} title={title} w={w} />
  </li>
}

function Price({ x: { price, condition }, t }: { x: CardFacts; t: ProductsProps["w"]["t"] }) {
  if (!price) return <div className="boxed-cost">{condition && <p className="state">{condition}</p>}<p>{t.noPrice}</p></div>
  return <div className="boxed-cost">
    {condition && <p className="state">{condition}</p>}
    <p>{price.was && <><s><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}{price.from && <small>{t.from} </small>}<strong>{price.now}</strong>{price.unit && <small>{` /\u00a0${price.unit}`}</small>}</p>
    {price.yours && <p><small>{t.yourPrice}</small></p>}
    {price.local && <p><small>{t.about} {price.local}</small></p>}
    {price.step && <p className="boxed-step"><b>{price.step.price}</b> {t.bulkFrom} {price.step.pieces}</p>}
  </div>
}

function Colours({ colours: { all, plain }, word }: { colours: CardFacts["colours"]; word: string }) {
  const dots = plain.slice(0, DOTS)
  return dots.length > 1 && <p className="boxed-colours">{dots.map((c) => <Swatch key={c} value={c} />)}{all.length > dots.length && <span aria-hidden>+{all.length - dots.length}</span>}<span className="unseen">{all.length} {word}</span></p>
}

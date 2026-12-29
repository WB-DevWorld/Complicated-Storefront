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

const DOTS = 4, SIZES = "(min-width: 1100px) 20rem, (min-width: 640px) 33vw, 50vw"

/** Products side by side, in a list or in one row that slides. Two lines carry the words: the name with its stars, and the price with the colours. */
export async function Pieces({ list, versions, rail, first, fresh, ...selling }: ProductsProps) {
  const cards = await cardsOf(list, selling, versions), { t } = selling.w
  return <><ul className={rail ? "grid pieces rail slide" : "grid pieces"}>{cards.map((x, i) => <Piece key={x.id} x={x} first={Boolean(first) && i === 0} fresh={fresh} w={selling.w} />)}</ul>{rail && <Arrows words={{ prev: t.prev, next: t.nextPage }} />}</>
}

function Piece({ x, first, fresh, w }: { x: CardFacts; first: boolean; fresh?: boolean; w: Selling["w"] }) {
  const { shop, path, lang, t } = w, { title, price } = x, [picture, other] = x.pictures
  return <li className="card piece">
    <Link href={x.href} prefetch={false}>
      <span className="pics"><Picture picture={picture} alt="" sizes={SIZES} priority={first} />{other && <Picture picture={other} alt="" sizes={SIZES} />}</span>
      <div className="named"><h3>{title}</h3><Stars shop={shop} product={x.id} t={t} lang={lang} /></div>
      {(x.kind ?? x.maker) && <p className="soft">{x.kind ?? x.maker}</p>}
      <div className="worth"><Price x={x} t={t} /><Colours colours={x.colours} word={t.colours} /></div>
      {(x.gone || price?.percent || fresh) && <span className="flags">{price?.percent && <b className="off">−{price.percent}%</b>}{x.gone && <b className="gone">{t.outOfStock}</b>}{fresh && <b className="fresh">{t.isNew}</b>}</span>}
      <Pending />
    </Link>
    <span className="peek"><Keep small shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} /><a href={x.page} data-quick="" aria-label={`${t.quickView}: ${title}`}><Icon name="eye" /></a></span>
    <AddOrChoose p={x.product} kinds={x.kinds} title={title} w={w} />
  </li>
}

function Price({ x: { price, condition }, t }: { x: CardFacts; t: Selling["w"]["t"] }) {
  if (!price) return <p className="soft">{t.noPrice}</p>
  return <div className="cost">
    <p>{price.from && <small>{t.from} </small>}{price.was && <s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s>} <strong className="price">{price.now}</strong>{price.unit && <small>{` /\u00a0${price.unit}`}</small>}</p>
    {condition && <p className="state">{condition}</p>}
    {price.yours && <p><small>{t.yourPrice}</small></p>}
    {price.local && <p><small>{t.about} {price.local}</small></p>}
    {price.step && <p className="bulk">{price.step.price} {t.bulkFrom} {price.step.pieces}</p>}
  </div>
}

function Colours({ colours: { all, plain }, word }: { colours: CardFacts["colours"]; word: string }) {
  const dots = plain.slice(0, DOTS)
  return dots.length > 1 && <span className="dots">{dots.map((c) => <Swatch key={c} value={c} />)}{all.length > dots.length && <small aria-hidden>+{all.length - dots.length}</small>}<span className="unseen">{all.length} {word}</span></span>
}

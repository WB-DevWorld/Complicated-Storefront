import Link from "next/link"
import { type CardFacts, cardsOf, type Selling } from "@/commerce/card"
import { Icon, Pending } from "@/components"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { AddOrChoose } from "@/components/catalogue/product-card"
import { Swatch } from "@/components/catalogue/swatch"
import { Stars } from "@/components/reviews"
import { Picture } from "@/media/picture"

const DOTS = 4, SIZES = "(min-width: 1100px) 20rem, (min-width: 640px) 33vw, 50vw"

/** The products of a list or a row. Two lines carry the words: the name with its stars, and the price with the colours. */
export async function Pieces({ list, versions, selling, rail }: { list: Parameters<typeof cardsOf>[0]; versions?: Map<string, string>; selling: Selling; /** One row that a phone slides. No picture in it is worth waiting for. */ rail?: boolean }) {
  const cards = await cardsOf(list, selling, versions)
  return <ul className={`grid pieces${rail ? " rail" : ""}`}>{cards.map((x, i) => <Piece key={x.id} x={x} first={!rail && i === 0} w={selling.w} />)}</ul>
}

function Piece({ x, first, w }: { x: CardFacts; first: boolean; w: Selling["w"] }) {
  const { shop, path, lang, t } = w, { title, price } = x, [picture, other] = x.pictures
  return <li className="card piece">
    <Link href={x.href} prefetch={false}>
      <span className="pics"><Picture picture={picture} alt="" sizes={SIZES} priority={first} />{other && <Picture picture={other} alt="" sizes={SIZES} />}</span>
      <div className="named"><h3>{title}</h3><Stars shop={shop} product={x.id} t={t} lang={lang} /></div>
      {(x.kind ?? x.maker) && <p className="soft">{x.kind ?? x.maker}</p>}
      <div className="worth"><Price x={x} t={t} /><Colours colours={x.colours} word={t.colours} /></div>
      {(x.gone || price?.percent) && <span className="flags">{price?.percent && <b className="off">−{price.percent}%</b>}{x.gone && <b className="gone">{t.outOfStock}</b>}</span>}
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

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

const DOTS = 5, WIDE = "(min-width: 1100px) 20rem, (min-width: 640px) 33vw, 50vw", IN_ROW = "(min-width: 900px) 16rem, (min-width: 640px) 33vw, 50vw"

/** Products side by side, on every page. The basket button and the closer look always stand under the price, so nothing moves under the mouse. */
export async function Wares({ list, versions, rail, first, fresh, ...selling }: ProductsProps) {
  const cards = await cardsOf(list, selling, versions), { t } = selling.w
  return <><ul className={rail ? "grid rail slide" : "grid"}>{cards.map((x, i) => <Ware key={x.id} x={x} first={first && i === 0} fresh={fresh} sizes={rail ? IN_ROW : WIDE} w={selling.w} />)}</ul>{rail && <Arrows words={{ prev: t.prev, next: t.nextPage }} />}</>
}
function Ware({ x, first, fresh, sizes, w }: { x: CardFacts; first?: boolean; fresh?: boolean; sizes: string; w: Selling["w"] }) {
  const { t, lang, shop, path } = w, [picture, other] = x.pictures, dots = x.colours.plain.slice(0, DOTS), line = x.kind ?? x.maker
  return <li className="card ware">
    <div className="pics"><Picture picture={picture} alt="" sizes={sizes} priority={first} />{other && <Picture picture={other} alt="" sizes={sizes} />}
      {(x.gone || fresh || x.price?.percent) && <p className="marks">{x.gone ? <b className="gone">{t.outOfStock}</b> : fresh && <b className="fresh">{t.isNew}</b>}{x.price?.percent && <b className="off">−{x.price.percent}%</b>}</p>}
    </div>
    <div className="tell">
      <h3><Link href={x.href} prefetch={false}>{x.title}<Pending /></Link></h3>
      <div className="called">{line && <p>{line}</p>}<Stars shop={shop} product={x.id} t={t} lang={lang} /></div>
      {dots.length > 1 && <p className="dots soft">{dots.map((c) => <Swatch key={c} value={c} />)}{x.colours.all.length > dots.length && <span aria-hidden>+{x.colours.all.length - dots.length}</span>}<span className="unseen">{x.colours.all.length} {t.colours}</span></p>}
      <Cost price={x.price} condition={x.condition} t={t} />
    </div>
    <div className="doing"><AddOrChoose p={x.product} kinds={x.kinds} title={x.title} w={w} />
      <a className="nearlook" href={x.page} data-quick="" aria-label={`${t.quickView}: ${x.title}`}><Icon name="search" /></a></div>
    <span className="peek"><Keep small shop={shop.id} path={path} id={x.id} name={x.title} words={keepWords(t)} /></span>
  </li>
}
/** What it costs, and everything that has to stand beside a price. */
function Cost({ price, condition, t }: Pick<CardFacts, "price" | "condition"> & { t: Selling["w"]["t"] }) {
  if (!price) return <p className="cost">{condition && <span className="state">{condition} </span>}<span className="soft">{t.noPrice}</span></p>
  return <div className="cost">
    <p>{price.from && <span className="soft">{t.from} </span>}{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}<span className="price">{price.now}</span>{price.unit && <span className="soft unit">{` /\u00a0${price.unit}`}</span>}</p>
    {condition && <p className="state">{condition}</p>}
    {price.yours && <p className="soft">{t.yourPrice}</p>}
    {price.local && <p className="soft">{t.about} {price.local}</p>}
    {price.step && <p><span className="bulk">{price.step.price} {t.bulkFrom} {price.step.pieces}</span></p>}
  </div>
}

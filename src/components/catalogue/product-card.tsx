import Link from "next/link"
import { type CardFacts, cardsOf, type Selling } from "@/commerce/card"
import type { Product, Variant } from "@/lib/medusa"
import { Picture } from "@/media/picture"
import { ownPartsOf } from "@/themes/own-parts"
import { cardOf, slides } from "../designs/shared"
import { Arrows } from "../arrows"
import { Icon } from "../icons"
import { Pending } from "../pending"
import { Stars } from "../reviews"
import { Keep } from "./keep"
import { keepWords } from "./keep-words"
import { mostOf } from "./offer"
import { Swatch } from "./swatch"

export type { Selling }

/** What goes into the basket at once when there is one kind, and the choice when there are several. Nothing when nobody can order it. `many` asks how many. */
export function AddOrChoose({ p, kinds, title, many, w: { t, path } }: { p: Product; kinds: Variant[]; title: string; many?: boolean; w: Selling["w"] }) {
  return kinds.length > 0 && <div className="act">{p.variants.length === 1
    ? <form method="post" action={`${path}/basket/add`} data-add="">
      <input type="hidden" name="variant" value={kinds[0]!.id} /><input type="hidden" name="handle" value={p.handle} />
      {many ? <span className="many"><button type="button" data-step="-1" aria-label={`${t.fewer}: ${title}`}>−</button>
        <input type="number" name="quantity" aria-label={`${t.quantity}: ${title}`} min={1} max={mostOf(kinds[0]!)} step={1} inputMode="numeric" required defaultValue={1} />
        <button type="button" data-step="1" aria-label={`${t.more}: ${title}`}>+</button></span> : <input type="hidden" name="quantity" value="1" />}
      <button><Icon name="basket" /><span>{t.add}</span><span className="unseen">: {title}</span></button></form>
    : <a className="button" href={`${path}/products/${encodeURIComponent(p.handle)}`} data-quick=""><Icon name="basket" /><span>{t.choices}</span><span className="unseen">: {title}</span></a>}</div>
}

const DOTS = 5
function Card({ x, first, fresh, w }: { x: CardFacts; first?: boolean; fresh?: boolean; w: Selling["w"] }) {
  const { lang, t, path } = w, { title, price, colours } = x
  const { full, kind, second, facts } = cardOf(w.shop.brand.design)
  const [picture, other] = x.pictures, wide = "(min-width: 640px) 15rem, 50vw"
  const dots = colours.plain.slice(0, DOTS), known = facts ? x.specs() : []
  return <li className="card"><Link href={x.href} prefetch={false}>
    <span className="pics"><Picture picture={picture} alt="" sizes={wide} priority={first} />{second && other && <Picture picture={other} alt="" sizes={wide} />}</span>
    {x.maker && <span className="soft maker">{x.maker}</span>}
    <h3>{title}</h3>
    <Stars shop={w.shop} product={x.id} t={t} lang={lang} />
    {kind && x.kind && <span className="soft kind">{x.kind}</span>}
    {full && <span className={`stock ${x.inStock ? "yes" : "no"}`}>{x.inStock ? t.inStock : t.outOfStock}</span>}
    {dots.length > 1 && <span className="dots soft">{dots.map((c) => <Swatch key={c} value={c} />)}{colours.all.length > dots.length && <span aria-hidden>+{colours.all.length - dots.length}</span>}<span className="unseen">{colours.all.length} {t.colours}</span></span>}
    <div className="cost">
      {!price ? <span className="soft">{t.noPrice}</span> : <>
        {price.from && <span className="soft">{t.from} </span>}
        {price.was && <s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s>} <span className="price">{price.now}</span>{price.unit && <span className="soft unit">{` /\u00a0${price.unit}`}</span>}
        {x.condition && <div className="state">{x.condition}</div>}
        {price.yours && <div className="soft">{t.yourPrice}</div>}
        {price.local && <div className="soft">{t.about} {price.local}</div>}
        {price.step && <div><span className="bulk">{price.step.price} {t.bulkFrom} {price.step.pieces}</span></div>}
      </>}
    </div>
    {!full && x.gone && <span className="gone">{t.outOfStock}</span>}
    {fresh && <span className="fresh">{t.isNew}</span>}
    {price?.percent && <span className="off">−{price.percent}%</span>}
    <Pending />
  </Link>
    <span className="peek"><Keep small shop={w.shop.id} path={path} id={x.id} name={title} words={keepWords(t)} /><a href={x.page} data-quick="" aria-label={`${t.quickView}: ${title}`}><Icon name="eye" /></a></span>
    <AddOrChoose p={x.product} kinds={x.kinds} title={title} many={full} w={w} />
    {full && x.code && <p className="sku soft"><b>{t.code}:</b> {x.code}</p>}
    {full && x.kinds.length > 1 && <p className="sku soft">{x.kinds.length} {t.toChoose}</p>}
    {known.length > 0 && <ul className="few">{known.map((x, i) => <li key={i}><span className="soft">{x.name}:</span> {x.value}</li>)}</ul>}
  </li>
}
export type ProductsProps = Selling & {
  list: Product[]
  /** The version to show and open, by the product's id, where a filter means one. */
  versions?: Map<string, string>
  /** One row that slides. */
  rail?: boolean
  /** Its first picture is most likely the largest on a phone's first screen. Set it once on a page. */
  first?: boolean
  fresh?: boolean
}
/** Products side by side, on every page: on the cards of the shop's theme (`Products` in its parts.tsx), or else on the usual ones. */
export async function Products(props: ProductsProps) {
  const { Products: Own } = await ownPartsOf(props.w.shop)
  return Own ? <Own {...props} /> : <Usual {...props} />
}
async function Usual({ list, versions, rail, first, fresh, ...selling }: ProductsProps) {
  const cards = await cardsOf(list, selling, versions)
  const slide = rail && slides(selling.w.shop.brand.design), { t } = selling.w
  return <><ul className={rail ? `grid rail${slide ? " slide" : ""}` : "grid"}>{cards.map((x, i) => <Card key={x.id} x={x} first={first && i === 0} fresh={fresh} w={selling.w} />)}</ul>{slide && <Arrows words={{ prev: t.prev, next: t.nextPage }} />}</>
}
export function WaitingRail() {
  return <ul className="grid rail" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <li className="card" key={i}><a><span className="pic wait" /><h3><span className="wait">&nbsp;</span></h3><span className="wait">&nbsp;</span></a></li>)}</ul>
}

import Link from "next/link"
import { kindOf } from "@/commerce/extras"
import { authorsOf, brandOf, shownCode } from "@/lib/catalogue"
import { stateOf } from "@/lib/condition"
import { isAvailable, market, type Product, type Variant } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { about, type place } from "@/lib/page"
import type { Rates } from "@/lib/rates"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { cardOf, slides } from "../designs/shared"
import { Arrows } from "../arrows"
import { Icon } from "../icons"
import { Pending } from "../pending"
import { Stars } from "../reviews"
import { Keep } from "./keep"
import { keepWords } from "./keep-words"
import { isPackChoice, specifications } from "./facts"
import { inStock, mostOf, offered, sale } from "./offer"
import { isColour, plainColour, Swatch } from "./swatch"

export type Selling = { w: ReturnType<typeof place>; currency: string; rates: Rates | null }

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

const DOTS = 5, FACTS = 4
/** What a shopper can choose and the first specifications, for a card with room for them. */
function few(p: Product, t: Selling["w"]["t"]) {
  const chosen = p.variants.length < 2 ? [] : (p.options ?? []).filter((o) => !isPackChoice(o.title)).map((o) => ({ name: o.title, value: [...new Set(p.variants.flatMap((v) => v.options?.find((x) => x.option_id === o.id)?.value ?? []))].join(", ") }))
  return [...chosen, ...specifications(p, t).flatMap((g) => g.specs)].filter((x) => x.value).slice(0, FACTS)
}
function Card({ p, version, first, fresh, canPay, w, currency, rates }: Selling & { p: Product; version?: string; first?: boolean; fresh?: boolean; canPay: boolean }) {
  const { country, lang, t, path } = w
  const priced = p.variants.filter((v) => v.calculated_price).sort((a, b) => a.calculated_price!.calculated_amount - b.calculated_price!.calculated_amount)
  const low = priced[0]
  const amount = low?.calculated_price?.calculated_amount
  const local = amount === undefined ? null : about(rates, amount, currency, country, lang)
  const step = quantitySteps(low?.prices, currency).sort((a, b) => a.amount - b.amount || a.from - b.from)[0]
  // Books are chosen by who wrote them.
  const maker = authorsOf(p)?.names.join(", ") ?? brandOf(p), here = `${path}/products/${encodeURIComponent(p.handle)}`, title = productWords(p, country, lang).title
  const unit = kindOf(low, lang).unit
  const kinds = canPay ? offered(w.shop, country, currency, p) : []
  const { full, kind, second, facts } = cardOf(w.shop.brand.design), has = inStock(w.shop, currency, p), sku = p.variants.length === 1 && shownCode(p.variants[0]!)
  const off = sale(low), [picture, other] = picturesOf(p, p.variants.find((v) => v.id === version), w.shop), wide = "(min-width: 640px) 15rem, 50vw", group = kind && p.categories?.at(-1)?.name
  // Only the colours somebody can have now.
  const colours = (p.options ?? []).filter((o) => isColour(o.title)).flatMap((o) => [...new Set(p.variants.filter(isAvailable).flatMap((v) => v.options?.find((x) => x.option_id === o.id)?.value ?? []))])
  const dots = colours.filter(plainColour).slice(0, DOTS)
  const known = facts ? few(p, t) : [], state = stateOf(p)?.said
  return <li className="card"><Link href={version ? `${here}?v=${encodeURIComponent(version)}` : here} prefetch={false}>
    <span className="pics"><Picture picture={picture} alt="" sizes={wide} priority={first} />{second && other && <Picture picture={other} alt="" sizes={wide} />}</span>
    {maker && <span className="soft maker">{maker}</span>}
    <h3>{title}</h3>
    <Stars shop={w.shop} product={p.id} t={t} lang={lang} />
    {group && <span className="soft kind">{group}</span>}
    {full && <span className={`stock ${has ? "yes" : "no"}`}>{has ? t.inStock : t.outOfStock}</span>}
    {dots.length > 1 && <span className="dots soft">{dots.map((c) => <Swatch key={c} value={c} />)}{colours.length > dots.length && <span aria-hidden>+{colours.length - dots.length}</span>}<span className="unseen">{colours.length} {t.colours}</span></span>}
    <div className="cost">
      {amount === undefined ? <span className="soft">{t.noPrice}</span> : <>
        {priced.at(-1)!.calculated_price!.calculated_amount > amount && <span className="soft">{t.from} </span>}
        {off && <s className="was"><span className="unseen">{t.priceBefore}: </span>{money(off.was, currency, lang)}</s>} <span className="price">{money(amount, currency, lang)}</span>{unit && <span className="soft unit">{` /\u00a0${unit}`}</span>}
        {state && <div className="state">{state}</div>}
        {low?.public_amount !== undefined && <div className="soft">{t.yourPrice}</div>}
        {local && <div className="soft">{t.about} {local}</div>}
        {step && step.amount < amount && <div><span className="bulk">{money(step.amount, currency, lang)} {t.bulkFrom} {step.from}{step.to === null ? "+" : ` – ${step.to}`}</span></div>}
      </>}
    </div>
    {!full && p.variants.length > 0 && !p.variants.some(isAvailable) && <span className="gone">{t.outOfStock}</span>}
    {fresh && <span className="fresh">{t.isNew}</span>}
    {off && off.off > 0 && <span className="off">−{off.off}%</span>}
    <Pending />
  </Link>
    <span className="peek"><Keep small shop={w.shop.id} path={path} id={p.id} name={title} words={keepWords(t)} /><a href={here} data-quick="" aria-label={`${t.quickView}: ${title}`}><Icon name="eye" /></a></span>
    <AddOrChoose p={p} kinds={kinds} title={title} many={full} w={w} />
    {full && sku && <p className="sku soft"><b>{t.code}:</b> {sku}</p>}
    {full && kinds.length > 1 && <p className="sku soft">{kinds.length} {t.toChoose}</p>}
    {known.length > 0 && <ul className="few">{known.map((x, i) => <li key={i}><span className="soft">{x.name}:</span> {x.value}</li>)}</ul>}
  </li>
}
/** `first` marks the picture most likely to be the largest on a phone's first screen. Set it once on a page. */
export async function Products({ list, versions, rail, first, fresh, ...selling }: Selling & { list: Product[]; /** The version to show and open, by the product's id, where a filter means one. */ versions?: Map<string, string>; rail?: boolean; first?: boolean; fresh?: boolean }) {
  const canPay = (await market(selling.w.shop, selling.w.country))?.canPay ?? false
  const slide = rail && slides(selling.w.shop.brand.design), { t } = selling.w
  return <><ul className={rail ? `grid rail${slide ? " slide" : ""}` : "grid"}>{list.map((p, i) => <Card key={p.id} p={p} version={versions?.get(p.id)} first={first && i === 0} fresh={fresh} canPay={canPay} {...selling} />)}</ul>{slide && <Arrows words={{ prev: t.prev, next: t.nextPage }} />}</>
}
export function WaitingRail() {
  return <ul className="grid rail" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <li className="card" key={i}><a><span className="pic wait" /><h3><span className="wait">&nbsp;</span></h3><span className="wait">&nbsp;</span></a></li>)}</ul>
}

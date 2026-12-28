import { WhenBack } from "@/components/wanted"
import { Fact } from "@/components/catalogue/fact"
import { Heed } from "@/components/catalogue/heed"
import Link from "next/link"
import { type CSSProperties, type ReactNode, Suspense } from "react"
import { extrasOf, kindOf } from "@/commerce/extras"
import { openingOf } from "@/commerce/points"
import type { ProductFacts } from "@/commerce/product"
import { Icon, Notice, Pending } from "@/components"
import { AskPrice } from "@/components/catalogue/ask-price"
import { Buy } from "@/components/catalogue/buy"
import { Description } from "@/components/catalogue/description"
import { Gallery } from "@/components/catalogue/gallery"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { NewRow } from "@/components/catalogue/new-row"
import { Products, WaitingRail } from "@/components/catalogue/product-card"
import { Recent } from "@/components/catalogue/recent"
import { Sending } from "@/components/catalogue/sending"
import { Counts, Customers, Nearby } from "@/components/catalogue/signals"
import { isColour, Swatch } from "@/components/catalogue/swatch"
import { PageLinks } from "@/components/page-links"
import { Reviews, Stars } from "@/components/reviews"
import { byCode } from "@/lib/catalogue"
import { placeOf } from "@/lib/signals"
import { Picture } from "@/media/picture"
import { pictureFor } from "@/media/pictures"
import { Breadcrumbs } from "@/seo/structured"
import { Maker } from "./maker"
import type { StudioSettings } from "./settings"
import { studioText } from "./text"

const ROW = 12, NEEDS = 8, SHORT = 190

/** One line that opens. */
const Fold = ({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) => <details className="fold-row" open={open}><summary>{title}<Icon name="next" /></summary>{children}</details>

/**
 * A white sheet with all pictures on the left and the buying on the right, in the order name, what it is, price, choice.
 * Under it panels: the details beside the description, who makes it, and what others think.
 */
export async function StudioProduct({ facts: x, settings }: { facts: ProductFacts; settings: StudioSettings }) {
  const { w, price, stock, pictures: shown, title, brand } = x, { shop, country, lang, t, path } = w, words = studioText(lang)
  const extra = extrasOf(x.product, country, lang), kind = kindOf(x.product.variants.find((v) => v.id === x.variant), lang), kept = keepWords(t)
  // A description without a short first sentence stands whole further down, and isn't cut here.
  const opening = openingOf(x.description ?? "", SHORT), summary = extra.summary ?? (opening.endsWith("…") ? "" : opening), own = brand?.handle && pictureFor(shop, lang, "brand", brand.handle)
  const plate = brand && (own ? <Picture picture={own} alt={brand.name} sizes="7rem" /> : brand.name)
  const delivery = x.canBuy && stock && price ? await Sending({ w, region: x.region, company: x.company, collect: x.collect, seller: stock.seller }) : null, pages = PageLinks({ w, of: ["delivery", "returns"] }), nearby = Nearby({ w, buy: !!x.buy && !x.collect })
  const crumbs = [...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: title, tail: `/products/${encodeURIComponent(x.handle)}` }]
  const right = x.description || x.files.length > 0 || x.videos.length > 0 || extra.questions.length > 0
  return <>
    <Breadcrumbs where={w} items={crumbs} />
    <article className="product">
      <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
        slides={shown.length ? shown.map((one, i) => <Picture key={one.src} picture={one} alt={one.alt ?? (i ? `${title}, ${t.picture.toLowerCase()} ${i + 1}` : title)} sizes={`(min-width: 700px) ${shown.length > 1 ? "28vw" : "56vw"}, 100vw`} priority={i === 0} />) : [<Picture key="none" alt="" />]}
        thumbs={shown.map((one) => <Picture key={one.src} picture={one} alt="" sizes="4.5rem" />)}
        large={shown.map((one) => one.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? one.src)} />
      <div className="offerings">
        <Notice t={t} code={x.error} />
        <header><h1>{title}</h1>{brand && (brand.href ? <Link className="plate" href={brand.href} prefetch={false}>{plate}</Link> : <span className="plate">{plate}</span>)}</header>
        <Stars shop={shop} product={x.id} t={t} lang={lang} to="#reviews" />
        {x.code && <p className="code"><strong>{t.code}:</strong> {x.code}</p>}
        {settings.offer && <Offer facts={x} ends={kind.saleEnds} />}
        {summary && <p className="gist">{summary}</p>}
        <div className="big">
          {!price ? <p>{t.noPrice}</p> : <>{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}<span className="price">{price.now}</span>{kind.unit && <span className="soft"> {words.per} {kind.unit}</span>}{price.percent && <> <span className="off">−{price.percent}%</span></>}</>}
          {price?.everybody && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {price.everybody}. {t.yourPriceMore}</span></p>}
          {price?.pack && <p>{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
          {price?.unit && <p className="soft">{price.unit}</p>}
          {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        </div>
        {stock && <p className={`stock ${stock.yes ? "yes" : "no"}`}>{!stock.yes ? t.outOfStock : stock.left !== undefined ? `${t.onlyLeft} ${stock.left}` : t.inStock}{stock.seller && <span> · {t.soldBy} {stock.seller}</span>}</p>}
        <Counts w={w} product={x.id} />
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        <Heed notices={x.notices} title={t.heed} />
        <Buy key={x.variant} steps={x.steps} form={x.buy && { ...x.buy, words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } }}
          bar={price && { title, price: price.now, picture: shown[0] }} keep={<Keep small shop={shop.id} path={path} id={x.id} name={title} words={kept} />}
          under={<Keep shop={shop.id} path={path} id={x.id} name={title} words={kept} />} words={{ bulk: t.bulk, ...x.stepWords }} />
        <WhenBack facts={x} />
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        <AskPrice w={w} variant={x.variant} />
        <div className="folds">
          {x.several.length > 0 && <Fold title={t.several}>
            <form method="post" action={x.add}><input type="hidden" name="handle" value={x.handle} /><table>
              <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
              <tbody>{x.several.map((k) => <tr key={k.id}><td>{k.title}</td><td>{k.price}</td>
                <td><input type="number" name={`q.${k.id}`} aria-label={`${t.quantity}, ${k.title}`} min={0} max={k.max} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
            </table><button>{t.addAll}</button></form></Fold>}
          {(delivery || pages) && <Fold title={words.sending} open={settings.delivery === "open"}>{delivery}{pages}</Fold>}
          {nearby && <Fold title={placeOf(w) ? t.visitUs : t.sameDay}>{nearby}</Fold>}
        </div>
        <Customers w={w} />
        <footer>
          {x.ask && <a className="button quiet" href={x.ask} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a>}
          {settings.share && <Share title={title} url={`${w.url}/products/${encodeURIComponent(x.handle)}`} words={words} />}
        </footer>
      </div>
    </article>
    <div className="particulars">
      <section aria-labelledby="specs"><h2 id="specs">{words.details}</h2>
        {extra.features.length > 0 && <ul className="points">{extra.features.map((f, i) => <li key={i}>{f}</li>)}</ul>}
        <Details facts={x} extra={extra} />
      </section>
      {right && <section aria-labelledby="description">
        <h2 id="description">{x.description ? t.description : t.files}</h2>
        {x.description && <Description source={x.description} more={t.readAll} />}
        {[...x.files, ...x.videos].length > 0 && <ul className="files">{[...x.files, ...x.videos].map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>}
        {extra.questions.length > 0 && <><h3>{words.questions}</h3>{extra.questions.map((q) => <Fold key={q.question} title={q.question}><p>{q.answer}</p></Fold>)}</>}
      </section>}
    </div>
    {settings.brand && <Suspense><Maker facts={x} /></Suspense>}
    <div className="opinions">
      {x.rating && <Spread rating={x.rating} lang={lang} />}
      <Reviews w={w} product={x.id} write={`${x.here}/review`} />
    </div>
    {extra.needs.length > 0 && <Suspense><Needs facts={x} codes={extra.needs} title={words.need} /></Suspense>}
    {x.related ? <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}><Alike facts={x} /></Suspense> : <NewRow w={w} but={x.id} />}
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

/** A sale, or else the best price for more pieces. Both are the shop's own prices, and without either there is no box. */
function Offer({ facts: { w, price, steps, stepWords }, ends }: { facts: ProductFacts; ends?: Date }) {
  const words = studioText(w.lang), best = steps.filter((s) => s.less).at(-1)
  if (!price?.was && !best) return null
  return <div className="offer"><span aria-hidden>%</span><div>
    <strong>{price?.was ? words.lower : words.more}</strong>
    <p>{price?.was ? <>{words.instead(price.was)}{ends && <> {words.until} <time dateTime={ends.toISOString()}>{ends.toLocaleDateString(w.lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time>.</>}</> : best && words.from(best.from, best.price, best.less!)}</p>
  </div></div>
}

/** What is known for certain about every product comes first, so the table is never empty, then what the PIM lists. Nothing twice. */
function Details({ facts: x, extra }: { facts: ProductFacts; extra: ReturnType<typeof extrasOf> }) {
  const { t, path, lang } = x.w, words = studioText(lang), kind = x.way.at(-1)
  const listed = new Set(x.specs.flatMap((g) => g.specs.map((s) => s.name.toLowerCase())))
  const uses = extra.applications.join(", "), said = x.specs.some((g) => g.specs.some((s) => s.value.toLowerCase() === uses.toLowerCase()))
  const first: { name: string; value: ReactNode }[] = [
    { name: words.brand, value: x.brand && (x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : x.brand.name) },
    { name: words.model, value: extra.model },
    { name: t.code, value: x.code },
    { name: words.category, value: kind && <Link href={`${path}/categories/${encodeURIComponent(kind.handle)}`} prefetch={false}>{kind.name}</Link> },
    { name: words.uses, value: !said && uses },
  ].filter((s) => s.value && !listed.has(s.name.toLowerCase()))
  // What the PIM lists without a heading goes on in the same table.
  const plain = x.specs.filter((g) => !g.group).flatMap((g) => g.specs), named = x.specs.filter((g) => g.group)
  return <>{[...(first.length + plain.length ? [{ group: "", specs: [...first, ...plain] }] : []), ...named].map((g, n) => <table key={n}>{g.group && <caption>{g.group}</caption>}
    <tbody>{g.specs.map((s, i) => <Fact key={i} {...s} all={t.seeAll} />)}</tbody></table>)}</>
}

/** How many gave each number of stars. */
function Spread({ rating, lang }: { rating: NonNullable<ProductFacts["rating"]>; lang: ProductFacts["w"]["lang"] }) {
  const words = studioText(lang)
  return <div className="spread"><p className="average" aria-hidden>{rating.average.toLocaleString(lang, { maximumFractionDigits: 1 })}</p>
    <ul>{[5, 4, 3, 2, 1].map((n) => { const many = rating.list.filter((r) => Math.round(r.stars) === n).length
      return <li key={n}><span>{words.stars(n)}</span><i aria-hidden style={{ "--part": `${(many / Math.max(1, rating.list.length)) * 100}%` } as CSSProperties} /><span>{many}</span></li> })}</ul></div>
}

/** Plain links, so nobody is followed: the other site hears of it only when somebody presses one. */
function Share({ title, url, words }: { title: string; url: string; words: ReturnType<typeof studioText> }) {
  const to = (base: string, ask: Record<string, string>) => `${base}?${new URLSearchParams(ask)}`
  const all = [
    { name: "WhatsApp", href: to("https://wa.me/", { text: `${title} ${url}` }) },
    { name: "Facebook", href: to("https://www.facebook.com/sharer/sharer.php", { u: url }) },
    { name: "X", href: to("https://x.com/intent/post", { text: title, url }) },
  ]
  return <div className="spread-word"><span id="share">{words.share}:</span><ul aria-labelledby="share">{all.map((s) => <li key={s.name}><a href={s.href} rel="nofollow noopener" target="_blank">{s.name}</a></li>)}
    <li><a href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`}>{words.email}</a></li></ul></div>
}
async function Needs({ facts: { w, region, selling }, codes, title }: { facts: ProductFacts; codes: string[]; title: string }) {
  const list = await byCode(w.shop, region, codes, NEEDS)
  return list.length ? <section className="section"><h2>{title}</h2><Products list={list} rail {...selling} /></section> : null
}
async function Alike({ facts: { related, selling, id } }: { facts: ProductFacts }) {
  const list = (await related?.(ROW)) ?? []
  return list.length ? <section className="section"><h2>{selling.w.t.related}</h2><Products list={list} rail {...selling} /></section> : <NewRow w={selling.w} but={id} />
}

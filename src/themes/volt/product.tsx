import { WhenBack } from "@/components/wanted"
import { Fact } from "@/components/catalogue/fact"
import { Heed } from "@/components/catalogue/heed"
import Link from "next/link"
import { Suspense } from "react"
import { extrasOf, kindOf } from "@/commerce/extras"
import { pointsOf, repeats } from "@/commerce/points"
import type { ProductFacts } from "@/commerce/product"
import { Icon, Notice, Pending } from "@/components"
import { AskPrice } from "@/components/catalogue/ask-price"
import { Buy } from "@/components/catalogue/buy"
import { Description } from "@/components/catalogue/description"
import { Gallery } from "@/components/catalogue/gallery"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { Products, WaitingRail } from "@/components/catalogue/product-card"
import { Recent } from "@/components/catalogue/recent"
import { Sending } from "@/components/catalogue/sending"
import { Counts, Customers, Nearby } from "@/components/catalogue/signals"
import { isColour, Swatch } from "@/components/catalogue/swatch"
import { PageLinks } from "@/components/page-links"
import { Reviews, Stars } from "@/components/reviews"
import { SoldBy } from "@/components/sold-by"
import { byCode } from "@/lib/catalogue"
import { placeOf } from "@/lib/signals"
import { Picture } from "@/media/picture"
import { Breadcrumbs } from "@/seo/structured"
import { plain } from "@/seo/words"
import { glanceOf, saysNothing } from "./glance"
import { Mark, markOf } from "./marks"
import type { VoltSettings } from "./settings"
import { voltText } from "./text"

type Product = ProductFacts["product"]
/** As many as one sliding row takes, and as many as the box in the product's own panel. */
const ROW = 12, NEEDS = 3, /** Fewer of the shop's other products don't make a row. */ OTHERS = 4

/** A supplier's list of short lines, and a text long enough for two columns, are each set in their own way. */
function shapeOf(text: string, told: string) {
  const lines = text.split(/<\/p>|<br[^>]*>|\n/i).map(plain).filter(Boolean)
  return lines.length >= 8 && lines.filter((l) => l.length <= 60).length >= lines.length * 0.8 ? "lines" : told.length > 600 ? "long" : undefined
}
/** The product page: everything needed to buy in one box, and what there is to read in wide boxes under it. */
export function VoltProduct({ facts: x, settings }: { facts: ProductFacts; settings: VoltSettings }) {
  const { w, price, stock, files, videos, pictures: shown } = x, { shop, lang, t, path } = w, words = voltText(lang)
  const extra = extrasOf(x.product, w.country, lang), kind = kindOf(x.product.variants.find((v) => v.id === x.variant), lang)
  // What people who know the product say goes with it. Never the product itself, and not again among the others like it.
  const needs = extra.needs.length ? byCode(shop, x.region, extra.needs, NEEDS + 1).then((all) => all.filter((p) => p.id !== x.id).slice(0, NEEDS)) : Promise.resolve([])
  const specs = x.specs.map((g) => ({ ...g, specs: g.specs.filter((s) => !saysNothing(s)) })).filter((g) => g.specs.length > 0)
  // A tile that says "no" tells nobody why to buy it. The full table still says so.
  const glance = glanceOf(specs.map((g) => ({ ...g, specs: g.specs.filter((s) => s.value !== t.no) })), settings.glance), spare = settings.beside ? shown.slice(1) : []
  // The product's own points come first. The first list in its text stands in for them, and then isn't said again there.
  const listed = pointsOf(x.description), points = extra.features.length ? extra.features : listed.points, text = !extra.features.length || repeats(points, listed.points) ? listed.rest : x.description ?? ""
  // Without tiles the points fill the room under the pictures. With them they get a panel of their own, with a picture.
  const ticks = points.length > 0 && <ul className="ticks">{points.map((f, i) => <li key={i}>{f}</li>)}</ul>, panel = glance.length > 0 && ticks, seen = panel ? spare[0] : undefined, second = panel ? spare[1] : spare[0]
  const uses = extra.applications.length > 0 && <div className="uses"><h3>{words.uses}</h3><ul>{extra.applications.map((use, i) => <li key={i}>{use}</li>)}</ul></div>, told = plain(text), read = told !== "", form = shapeOf(text, told)
  const sending = x.canBuy && stock && price && <Sending w={w} region={x.region} company={x.company} collect={x.collect} seller={stock.seller} />
  const links = (list: typeof files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const parts = [
    panel && { id: "features", title: words.features, inside: <div className={seen ? "points pictured" : "points"}>{seen && <Picture picture={seen} alt="" sizes="(min-width: 900px) 36rem, 100vw" />}<div>{panel}{uses}</div></div> },
    (read || (uses && !panel)) && { id: "description", title: read ? t.description : words.uses, inside: <div className={second ? "read pictured" : "read"}>
      <div className={form}>{read && <Description source={text} more={t.readAll} />}{!panel && uses}</div>{second && <Picture picture={second} alt="" sizes="(min-width: 900px) 36rem, 100vw" />}</div> },
    specs.length > 0 && { id: "specs", title: t.specs, inside: <div className="groups">{specs.map((g) => <table key={g.group}>{g.group && <caption><Mark name={markOf(g.group)} />{g.group}</caption>}
      <tbody>{g.specs.map((s, i) => <Fact key={i} {...s} all={t.seeAll} />)}</tbody></table>)}</div> },
    extra.questions.length > 0 && { id: "questions", title: words.questions, inside: <div className="asked">{extra.questions.map((q) => <details key={q.question}><summary>{q.question}<Icon name="next" /></summary><p>{q.answer}</p></details>)}</div> },
    files.length > 0 && { id: "files", title: t.files, inside: links(files) },
    videos.length > 0 && { id: "videos", title: t.videos, inside: links(videos) },
  ].filter((part) => !!part)
  const jumps = [{ id: "product", title: words.overview }, ...parts, ...(x.rating || x.review ? [{ id: "reviews", title: t.reviews }] : [])]

  // Opening hours or price steps make the buying column long. Then there is room under the pictures.
  const beside = placeOf(w) !== null || x.steps.length > 0, goes = extra.needs.length > 0 && <Suspense><Needs list={needs} title={words.needs} selling={x.selling} /></Suspense>

  return <>
    <Breadcrumbs where={w} items={[...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: x.title, tail: `/products/${encodeURIComponent(x.handle)}` }]} />
    {jumps.length > 2 && <nav className="jump" aria-label={t.onThisPage}><ul>{jumps.map((part) => <li key={part.id}><a href={`#${part.id}`}>{part.title}</a></li>)}</ul></nav>}
    <article className="product" id="product">
      <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
        slides={shown.length ? shown.map((one, i) => <Picture key={one.src} picture={one} alt={one.alt ?? (i ? `${x.title}, ${t.picture.toLowerCase()} ${i + 1}` : x.title)} sizes="(min-width: 900px) 50rem, 100vw" priority={i === 0} />) : [<Picture key="none" alt="" />]}
        thumbs={shown.map((one) => <Picture key={one.src} picture={one} alt="" sizes="7.5rem" />)}
        large={shown.map((one) => one.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? one.src)} />
      <div className="deal">
        <Notice t={t} code={x.error} />
        <h1>{x.title}</h1>
        {(x.code || x.brand || extra.model) && <p className="ids">{x.code && <span>{words.sku}: <span className="soft">{x.code}</span></span>}
          {x.brand && <span>{t.brand}: {x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : <span className="soft">{x.brand.name}</span>}</span>}
          {extra.model && <span>{words.model}: <span className="soft">{extra.model}</span></span>}</p>}
        <Stars shop={shop} product={x.id} t={t} lang={lang} to="#reviews" />
        {extra.summary && <p className="brief">{extra.summary}</p>}
        {settings.delivery === "top" && sending}
        <div className="big">
          {!price ? <p>{t.noPrice}</p> : <>{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}<span className="price">{price.now}</span>{kind.unit && <span className="soft"> / {kind.unit}</span>}{price.percent && <> <span className="off">−{price.percent}%</span></>}</>}
          {kind.saleEnds && <p className="soft">{words.ends} <time dateTime={kind.saleEnds.toISOString()}>{kind.saleEnds.toLocaleDateString(lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time></p>}
          {price?.everybody && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {price.everybody}. {t.yourPriceMore}</span></p>}
          {price?.pack && <p>{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
          {price?.unit && <p className="soft">{price.unit}</p>}
          {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        </div>
        {stock && <p className={`stock ${stock.yes ? "yes" : "no"}`}>{!stock.yes ? t.outOfStock : stock.left !== undefined ? `${t.onlyLeft} ${stock.left}` : t.inStock}{stock.seller && <span> · <SoldBy w={w} seller={stock.seller} page={stock.sellerPage} /></span>}</p>}
        <Counts w={w} product={x.id} />
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        <Heed notices={x.notices} title={t.heed} />
        <Buy key={x.variant} steps={x.steps} form={x.buy ? { ...x.buy, words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } } : undefined}
          bar={price && { title: x.title, price: price.now, picture: shown[0] }}
          keep={<Keep small shop={shop.id} path={path} id={x.id} name={x.title} words={keepWords(t)} />}
          words={{ bulk: t.bulk, ...x.stepWords }} />
        <Keep shop={shop.id} path={path} id={x.id} name={x.title} words={keepWords(t)} />
        <AskPrice w={w} variant={x.variant} />
        {x.several.length > 0 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={x.add}><input type="hidden" name="handle" value={x.handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{x.several.map((kind) => <tr key={kind.id}><td>{kind.title}</td><td>{kind.price}</td>
              <td><input type="number" name={`q.${kind.id}`} aria-label={`${t.quantity}, ${kind.title}`} min={0} max={kind.max} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        {settings.delivery === "bottom" && sending}
        <WhenBack facts={x} />
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        {!beside && goes}
        {x.ask && <p className="ask"><a className="button quiet" href={x.ask} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
        <PageLinks w={w} of={["delivery", "returns"]} />
        <Nearby w={w} buy={!!x.buy && !x.collect} />
        <Customers w={w} />
      </div>
      {glance.length > 0 && <section className="glance" aria-labelledby="glance">
        <header><h2 id="glance">{words.glance}</h2><a href="#specs">{words.allSpecs}<Icon name="next" /></a></header>
        <dl>{glance.map((s, i) => <div key={i}><dt><Mark name={markOf(s.name)} />{s.name}</dt><dd>{s.value}</dd></div>)}</dl>
      </section>}
      {!panel && ticks && <section className="glance" aria-labelledby="features"><header><h2 id="features">{words.features}</h2></header>{ticks}</section>}
      {beside && goes}
    </article>
    {parts.length > 0 && <div className="under">{parts.map((part) => <section className="facts" id={part.id} key={part.id}><h2>{part.title}</h2>{part.inside}</section>)}</div>}
    <Reviews w={w} product={x.id} write={`${x.here}/review`} />
    <Suspense fallback={<section className="section"><h2>{x.related ? t.related : t.newest}</h2><WaitingRail /></section>}><Alike facts={x} needs={needs} /></Suspense>
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

async function Needs({ list, title, selling }: { list: Promise<Product[]>; title: string; selling: ProductFacts["selling"] }) {
  const all = await list
  return all.length ? <section className="needs"><h2>{title}</h2><Products list={all} {...selling} /></section> : null
}
/** Others of its kind. Without any, the rest of the shop, under a title that claims no more, when that fills a row. */
async function Alike({ facts: { related, newest, selling }, needs }: { facts: ProductFacts; needs: Promise<Product[]> }) {
  const [all = [], above] = await Promise.all([related?.(ROW), needs]), shown = new Set(above.map((p) => p.id)), left = (list: Product[]) => list.filter((p) => !shown.has(p.id))
  const alike = left(all), rest = alike.length ? [] : left(await newest(ROW)), list = rest.length >= OTHERS ? rest : alike, { t } = selling.w
  return list.length ? <section className="section"><h2>{alike.length ? t.related : t.newest}</h2><Products list={list} rail {...selling} /></section> : null
}

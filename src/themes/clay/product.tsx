import { WhenBack } from "@/components/wanted"
import { Fact } from "@/components/catalogue/fact"
import { Heed } from "@/components/catalogue/heed"
import Link from "next/link"
import { type ReactNode, Suspense } from "react"
import type { z } from "zod"
import { extrasOf, kindOf } from "@/commerce/extras"
import type { ProductFacts } from "@/commerce/product"
import { Icon, Notice, Pending } from "@/components"
import { AskPrice } from "@/components/catalogue/ask-price"
import { Buy } from "@/components/catalogue/buy"
import { Description } from "@/components/catalogue/description"
import { Gallery } from "@/components/catalogue/gallery"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { NewRow } from "@/components/catalogue/new-row"
import { offered } from "@/components/catalogue/offer"
import { Products, WaitingRail } from "@/components/catalogue/product-card"
import { Recent } from "@/components/catalogue/recent"
import { Sending } from "@/components/catalogue/sending"
import { Counts, Customers, Nearby } from "@/components/catalogue/signals"
import { isColour, Swatch } from "@/components/catalogue/swatch"
import { Promises } from "@/components/content"
import { PageLinks } from "@/components/page-links"
import { Reviews, Stars } from "@/components/reviews"
import { SoldBy } from "@/components/sold-by"
import { byCode } from "@/lib/catalogue"
import type { Product } from "@/lib/medusa"
import { Picture } from "@/media/picture"
import { Breadcrumbs } from "@/seo/structured"
import { plain, productWords } from "@/seo/words"
import { designText } from "@/text/designs"
import { Together } from "./live"
import type settings from "./settings"
import { clayText } from "./text"

/** As many of the shop's promises as stand beside each other. */
const PROMISES = 3
/** So many others stand beside the product under "Goes well with it". */
const BESIDE = 2
/** With fewer lines of facts than this, the shop's address stands under them, so that both columns end near each other. */
const FEW = 4

/** "Size: One" tells nobody anything. */
const SIZE = /^(size|taille)$/i, ONE = /^(one|one size|taille unique)$/i

const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section className="facts" id={id}><h2>{title}</h2>{children}</section>

/**
 * All pictures on the left, staggered, and beside them what it costs, how to buy it and what it is. Under both,
 * in two columns over the whole page, the longer facts and how it comes, and then what others think.
 */
export function ClayProduct({ facts: x, settings: own }: { facts: ProductFacts; settings: z.output<typeof settings> }) {
  const { w, price, stock, pictures: shown } = x, { shop, country, lang, t, path } = w, words = clayText(lang)
  const extra = extrasOf(x.product, country, lang), kind = kindOf(x.product.variants.find((v) => v.id === x.variant), lang)
  // Nothing is said twice: a point or a line that the description or the table has already stays there.
  const told = plain(x.description ?? "").toLowerCase(), features = extra.features.filter((f) => !told.includes(f.toLowerCase()))
  const given = x.specs.map((g) => ({ ...g, specs: g.specs.filter((s) => !(SIZE.test(s.name) && ONE.test(s.value))) })).filter((g) => g.specs.length)
  const listed = new Set(given.flatMap((g) => g.specs.flatMap((s) => [s.name.toLowerCase(), s.value.toLowerCase()])))
  const more = [{ name: words.model, value: extra.model }, { name: words.uses, value: extra.applications.join(", ") }].flatMap(({ name, value }) => (value && !listed.has(name.toLowerCase()) && !listed.has(value.toLowerCase()) ? [{ name, value }] : []))
  const specs = more.length ? [{ group: "", specs: more }, ...given] : given
  const promises = own.promises && shop.content.home.find((part) => part.kind === "promises")
  const links = (list: typeof x.files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const keep = <Keep small shop={shop.id} path={path} id={x.id} name={x.title} words={keepWords(t)} />
  const lines = specs.reduce((n, g) => n + g.specs.length, 0) + extra.questions.length + x.files.length + x.videos.length, few = lines < FEW
  const about = lines > 0 && <>
    {specs.length > 0 && <Part id="specs" title={t.specs}>{specs.map((g, n) => <table key={n}>{g.group && <caption>{g.group}</caption>}
      <tbody>{g.specs.map((s, i) => <Fact key={i} {...s} all={t.seeAll} />)}</tbody></table>)}</Part>}
    {extra.questions.length > 0 && <Part id="questions" title={words.questions}>{extra.questions.map((q) => <details key={q.question}><summary>{q.question}<Icon name="next" /></summary><p>{q.answer}</p></details>)}</Part>}
    {x.files.length > 0 && <Part id="files" title={t.files}>{links(x.files)}</Part>}
    {x.videos.length > 0 && <Part id="videos" title={t.videos}>{links(x.videos)}</Part>}
  </>
  const place = <><Nearby w={w} buy={!!x.buy && !x.collect} /><Customers w={w} /></>
  const beside = x.buy && extra.needs.length > 0 ? besides(x, extra.needs) : undefined
  return <>
    <Breadcrumbs where={w} items={[...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: x.title, tail: `/products/${encodeURIComponent(x.handle)}` }]} />
    <article className="product" data-pictures={own.pictures}>
      <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
        slides={shown.length ? shown.map((one, i) => <Picture key={one.src} picture={one} alt={one.alt ?? (i ? `${x.title}, ${t.picture.toLowerCase()} ${i + 1}` : x.title)} sizes="(min-width: 700px) 45vw, 100vw" priority={i === 0} />) : [<Picture key="none" alt="" />]}
        thumbs={[]} large={shown.map((one) => one.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? one.src)} />
      <div className="told">
        <Notice t={t} code={x.error} />
        {x.brand && <p className="maker">{x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : x.brand.name}</p>}
        <h1>{x.title}</h1>
        <div className="worth">
          <p className="big">{!price ? t.noPrice : <>{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}<span className="price">{price.now}</span>{kind.unit && <span className="unit"> / {kind.unit}</span>}{price.percent && <> <span className="off">−{price.percent}%</span></>}</>}</p>
          <Stars shop={shop} product={x.id} t={t} lang={lang} to="#reviews" />
          {stock && <p className={`stock ${stock.yes ? "yes" : "no"}`}>{!stock.yes ? t.outOfStock : stock.left !== undefined ? `${t.onlyLeft} ${stock.left}` : t.inStock}</p>}
        </div>
        {kind.saleEnds && <p className="ends">{words.offerEnds} <time dateTime={kind.saleEnds.toISOString()}>{kind.saleEnds.toLocaleDateString(lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time></p>}
        {extra.summary && !told.startsWith(extra.summary.toLowerCase()) && <p className="summary">{extra.summary}</p>}
        <Counts w={w} product={x.id} />
        {price?.everybody && <p className="soft">{t.yourPrice}. {t.publicPrice}: {price.everybody}. {t.yourPriceMore}</p>}
        {price?.pack && <p className="soft">{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
        {price?.unit && <p className="soft">{price.unit}</p>}
        {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        <div className="order">
          <Heed notices={x.notices} title={t.heed} />
          <Buy key={x.variant} steps={x.steps} form={x.buy && { ...x.buy, words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } }}
            bar={price && { title: x.title, price: price.now, picture: shown[0] }} keep={keep} under={<div className="hold">{keep}</div>}
            words={{ bulk: t.bulk, ...x.stepWords, saving: x.steps.some((s) => s.less) ? designText(lang).saving : undefined }} />
        </div>
        <WhenBack facts={x} />
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        <AskPrice w={w} variant={x.variant} />
        {x.several.length > 0 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={x.add}><input type="hidden" name="handle" value={x.handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{x.several.map((kind) => <tr key={kind.id}><td>{kind.title}</td><td>{kind.price}</td>
              <td><input type="number" name={`q.${kind.id}`} aria-label={`${t.quantity}, ${kind.title}`} min={0} max={kind.max} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        {x.description && <Part id="description" title={t.description}><Description source={x.description} more={t.readAll} /></Part>}
        {features.length > 0 && <Part id="features" title={words.features}><ul className="points">{features.map((f, i) => <li key={i}>{f}</li>)}</ul></Part>}
        {promises && <Promises w={w} part={{ ...promises, promises: promises.promises.slice(0, PROMISES) }} />}
        {(x.code || stock?.seller) && <p className="soft code">{x.code && `${t.code}: ${x.code}`}{x.code && stock?.seller && " · "}{stock?.seller && <SoldBy w={w} seller={stock.seller} page={stock.sellerPage} />}</p>}
        {x.ask && <p className="ask"><a className="button quiet" href={x.ask} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
      </div>
    </article>
    <div className="further">
      {about && <div>{about}{few && place}</div>}
      <div>
        {x.canBuy && stock && price && <Sending w={w} region={x.region} company={x.company} collect={x.collect} seller={stock.seller} />}
        <PageLinks w={w} of={["delivery", "returns"]} />
      </div>
      {!(about && few) && <div>{place}</div>}
    </div>
    <Reviews w={w} product={x.id} write={`${x.here}/review`} />
    {beside && <Suspense><Beside facts={x} chosen={beside} /></Suspense>}
    {x.related && <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}><Alike facts={x} above={beside} /></Suspense>}
    {!x.related && <NewRow w={w} but={x.id} above={beside} />}
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

async function Alike({ facts: { related, selling, id }, above }: { facts: ProductFacts; above?: Promise<Product[]> }) {
  const list = (await related?.()) ?? []
  return list.length ? <section className="section"><h2>{selling.w.t.related}</h2><Products list={list} rail {...selling} /></section> : <NewRow w={selling.w} but={id} above={above} />
}

/** What the PIM says goes with it and can be ordered here now. An error leaves the part out, not the page. */
async function besides(x: ProductFacts, codes: string[]) {
  const { shop, country } = x.w, found = await byCode(shop, x.region, codes, BESIDE + 1).catch(() => [])
  return found.filter((p) => p.id !== x.id && offered(shop, country, x.selling.currency, p).length > 0).slice(0, BESIDE)
}

/** What people who know the product say goes with it, to take along at once. Nothing until they say so, and only what can be ordered here now. */
async function Beside({ facts: x, chosen }: { facts: ProductFacts; chosen: Promise<Product[]> }) {
  const { shop, country, lang, t } = x.w, { currency } = x.selling, words = clayText(lang), now = x.product.variants.find((v) => v.id === x.variant)
  const found = await chosen
  const kinds = (p: typeof x.product, list: typeof p.variants) => list.map((v) => ({ id: v.id, title: p.variants.length > 1 ? v.title : "", price: v.calculated_price!.calculated_amount }))
  return found.length > 0 && now?.calculated_price && <section className="section together"><h2>{words.together}</h2>
    <Products list={[x.product, ...found]} {...x.selling} />
    <Together key={now.id} action={x.add} handle={x.handle} currency={currency} lang={lang}
      items={[{ name: x.title, kinds: kinds(x.product, [now]), own: true }, ...found.map((p) => ({ name: productWords(p, country, lang).title, kinds: kinds(p, offered(shop, country, currency, p)) }))]}
      words={{ sum: Array.from({ length: found.length + 1 }, (_, i) => words.forItems(i + 1)), add: words.addAll, kind: t.kind }} />
  </section>
}

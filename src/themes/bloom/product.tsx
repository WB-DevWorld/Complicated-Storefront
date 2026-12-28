import { WhenBack } from "@/components/wanted"
import { Fact } from "@/components/catalogue/fact"
import { Heed } from "@/components/catalogue/heed"
import Link from "next/link"
import { Suspense } from "react"
import { extrasOf, kindOf } from "@/commerce/extras"
import { openingOf, pointsOf, repeats } from "@/commerce/points"
import type { ProductFacts } from "@/commerce/product"
import { Icon, Notice, Pending } from "@/components"
import { AskPrice } from "@/components/catalogue/ask-price"
import { Buy } from "@/components/catalogue/buy"
import { Description } from "@/components/catalogue/description"
import { Fold } from "@/components/catalogue/fold"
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
import { SoldBy } from "@/components/sold-by"
import { byCode } from "@/lib/catalogue"
import { Picture } from "@/media/picture"
import { Breadcrumbs } from "@/seo/structured"
import type { BloomSettings } from "./settings"
import { bloomText } from "./text"

const ROW = 12, NEEDS = 8, SCENES = 4, SHORT = 190
/** Specifications that stand in for key points: as many as this, and no longer than this. */
const LINES = 6, BRIEF = 40, LEAST = 3

/** The product page: a large picture with the key points under it, and one quiet panel with everything needed to buy. What there is to read opens from the side. */
export function BloomProduct({ facts: x, settings }: { facts: ProductFacts; settings: BloomSettings }) {
  const { w, price, stock, files, videos, pictures: shown, title } = x, { shop, country, lang, t, path } = w, words = bloomText(lang)
  const extra = extrasOf(x.product, country, lang), kind = kindOf(x.product.variants.find((v) => v.id === x.variant), lang)
  const specs = specsOf(x, extra, words)
  const listed = pointsOf(x.description), points = !settings.points ? [] : extra.features.length ? extra.features : listed.points
  // A list that stands as key points already isn't said again in the description.
  const about = points.length > 0 && repeats(points, listed.points) ? listed.rest : x.description ?? ""
  const short = specs.flatMap((g) => g.specs).filter((s) => s.name.length + s.value.length <= BRIEF).slice(0, LINES), glance = settings.points && !points.length && short.length >= LEAST ? short : []
  // The description stands under the picture where there are no key points, or where it would be the only text in a panel.
  const alone = specs.length + files.length + videos.length + extra.questions.length === 0
  const beside = settings.points && Boolean(about.trim()) && (alone || (!points.length && !glance.length))
  const summary = !settings.summary ? "" : extra.summary ?? (beside ? "" : openingOf(x.description ?? "", SHORT))
  // It stands on the side that has less to say.
  const nearby = <Nearby w={w} buy={!!x.buy && !x.collect} />
  const scenes = settings.scenes && shown.length > SCENES ? shown.slice(1, SCENES + 1) : []
  const links = (list: typeof files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const panels = [
    about.trim() && !beside && { id: "description", title: t.description, inside: <Description source={about} /> },
    specs.length > 0 && { id: "specs", title: t.specs, inside: specs.map((g) => <table key={g.group}>{g.group && <caption>{g.group}</caption>}
      <tbody>{g.specs.map((s, i) => <Fact key={i} {...s} all={t.seeAll} />)}</tbody></table>) },
    files.length > 0 && { id: "files", title: t.files, inside: links(files) },
    videos.length > 0 && { id: "videos", title: t.videos, inside: links(videos) },
    extra.questions.length > 0 && { id: "questions", title: words.questions, inside: extra.questions.map((q) => <div key={q.question}><h3>{q.question}</h3><p>{q.answer}</p></div>) },
  ].filter((part) => !!part)

  return <>
    <Breadcrumbs where={w} items={[...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: title, tail: `/products/${encodeURIComponent(x.handle)}` }]} />
    <article className="product">
      <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
        slides={shown.length ? shown.map((one, i) => <Picture key={one.src} picture={one} alt={one.alt ?? (i ? `${title}, ${t.picture.toLowerCase()} ${i + 1}` : title)} sizes="(min-width: 900px) 60vw, 100vw" priority={i === 0} />) : [<Picture key="none" alt="" />]}
        thumbs={shown.map((one) => <Picture key={one.src} picture={one} alt="" sizes="5rem" />)}
        large={shown.map((one) => one.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? one.src)} />
      <div className="deal">
        <Notice t={t} code={x.error} />
        {x.brand && <p className="soft maker">{x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : x.brand.name}</p>}
        <h1>{title}</h1>
        <Stars shop={shop} product={x.id} t={t} lang={lang} to="#reviews" />
        {x.code && <p className="soft code">{t.code}: {x.code}</p>}
        <div className="big">
          {!price ? <p>{t.noPrice}</p> : <>{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}<span className="price">{price.now}</span>{kind.unit && <span className="soft"> {words.per} {kind.unit}</span>}{price.percent && <> <span className="off">−{price.percent}%</span></>}</>}
          {kind.saleEnds && <p className="soft">{words.offerEnds} <time dateTime={kind.saleEnds.toISOString()}>{kind.saleEnds.toLocaleDateString(lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time></p>}
          {price?.everybody && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {price.everybody}. {t.yourPriceMore}</span></p>}
          {price?.pack && <p>{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
          {price?.unit && <p className="soft">{price.unit}</p>}
          {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        </div>
        {stock && <p className={`stock ${stock.yes ? "yes" : "no"}`}>{!stock.yes ? t.outOfStock : stock.left !== undefined ? `${t.onlyLeft} ${stock.left}` : t.inStock}{stock.seller && <span> · <SoldBy w={w} seller={stock.seller} page={stock.sellerPage} /></span>}</p>}
        <Counts w={w} product={x.id} />
        {summary && <p className="brief">{summary}</p>}
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        {panels.length > 0 && <div className="openers">{panels.map((p) => <Fold key={p.id} shop={shop} id={p.id} title={p.title} close={t.close}>{p.inside}</Fold>)}</div>}
        <Heed notices={x.notices} title={t.heed} />
        <Buy key={x.variant} steps={x.steps} form={x.buy ? { ...x.buy, words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } } : undefined}
          bar={price && { title, price: price.now, picture: shown[0] }}
          keep={<Keep small shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} />}
          words={{ bulk: t.bulk, ...x.stepWords }} />
        <Keep shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} />
        <AskPrice w={w} variant={x.variant} />
        {x.several.length > 0 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={x.add}><input type="hidden" name="handle" value={x.handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{x.several.map((k) => <tr key={k.id}><td>{k.title}</td><td>{k.price}</td>
              <td><input type="number" name={`q.${k.id}`} aria-label={`${t.quantity}, ${k.title}`} min={0} max={k.max} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        {x.canBuy && stock && price && <Sending w={w} region={x.region} company={x.company} collect={x.collect} seller={stock.seller} />}
        <WhenBack facts={x} />
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        {x.ask && <p className="ask"><a className="button quiet" href={x.ask} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
        <PageLinks w={w} of={["delivery", "returns"]} />
        {beside && nearby}
        <Customers w={w} />
        {settings.share && <Share title={title} url={`${w.url}/products/${encodeURIComponent(x.handle)}`} words={words} />}
      </div>
      <div className="beneath">
        {points.length > 0 && <section className="points" aria-labelledby="points"><h2 id="points">{words.points}</h2><ul>{points.map((p, i) => <li key={i}>{p}</li>)}</ul></section>}
        {glance.length > 0 && <section className="points" aria-labelledby="points"><h2 id="points">{words.points}</h2><dl>{glance.map((s, i) => <div key={i}><dt>{s.name}</dt><dd>{s.value}</dd></div>)}</dl></section>}
        {beside && <section className="points" id="description"><h2>{t.description}</h2><Description source={about} more={t.readAll} /></section>}
        {!beside && nearby}
      </div>
    </article>
    {scenes.length > 0 && <ul className="scenes" aria-hidden>{scenes.map((one) => <li key={one.src}><Picture picture={one} alt="" sizes="(min-width: 900px) 25vw, 45vw" /></li>)}</ul>}
    <Reviews w={w} product={x.id} write={`${x.here}/review`} />
    {extra.needs.length > 0 && <Suspense><Needs facts={x} codes={extra.needs} title={words.need} /></Suspense>}
    {x.related && <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}><Alike facts={x} /></Suspense>}
    {!x.related && <NewRow w={w} but={x.id} />}
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

/** Model first and what it is for last, around what the product's record lists. Nothing twice. */
function specsOf(x: ProductFacts, extra: ReturnType<typeof extrasOf>, words: ReturnType<typeof bloomText>): ProductFacts["specs"] {
  const has = (name: string) => x.specs.some((g) => g.specs.some((s) => s.name.toLowerCase() === name.toLowerCase()))
  const own = (name: string, value?: string) => (value && !has(name) ? [{ name, value }] : [])
  const first = own(words.model, extra.model), last = own(words.suits, extra.applications.join(", "))
  const [head, ...rest] = x.specs
  // The product's own groups keep their headings, so ours stand in the part without one.
  if (head && !head.group) return [{ ...head, specs: [...first, ...head.specs, ...last] }, ...rest]
  return first.length + last.length ? [{ group: "", specs: [...first, ...last] }, ...x.specs] : x.specs
}
/** Plain links, so nobody is followed: the other site hears of it only when somebody presses one. */
function Share({ title, url, words }: { title: string; url: string; words: ReturnType<typeof bloomText> }) {
  const to = (base: string, ask: Record<string, string>) => `${base}?${new URLSearchParams(ask)}`
  const all = [
    { name: "WhatsApp", mark: <Icon name="whatsapp" />, href: to("https://wa.me/", { text: `${title} ${url}` }) },
    { name: "Facebook", mark: "f", href: to("https://www.facebook.com/sharer/sharer.php", { u: url }) },
    { name: "X", mark: "X", href: to("https://x.com/intent/post", { text: title, url }) },
  ]
  return <div className="share"><span id="share">{words.share}:</span><ul aria-labelledby="share">{all.map((s) => <li key={s.name}><a href={s.href} rel="nofollow noopener" target="_blank" title={s.name}><span className="unseen">{s.name}</span><span aria-hidden>{s.mark}</span></a></li>)}
    <li><a href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`} title={words.email}><span className="unseen">{words.email}</span><Icon name="mail" /></a></li></ul></div>
}
async function Needs({ facts: { w, region, selling }, codes, title }: { facts: ProductFacts; codes: string[]; title: string }) {
  const list = await byCode(w.shop, region, codes, NEEDS)
  return list.length ? <section className="section"><h2>{title}</h2><Products list={list} rail {...selling} /></section> : null
}
async function Alike({ facts: { related, selling, id } }: { facts: ProductFacts }) {
  const list = (await related?.(ROW)) ?? []
  return list.length ? <section className="section"><h2>{selling.w.t.related}</h2><Products list={list} rail {...selling} /></section> : <NewRow w={selling.w} but={id} />
}

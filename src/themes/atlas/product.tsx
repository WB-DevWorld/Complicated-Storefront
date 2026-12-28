import { WhenBack } from "@/components/wanted"
import { Fact } from "@/components/catalogue/fact"
import { Heed } from "@/components/catalogue/heed"
import Link from "next/link"
import { Suspense } from "react"
import { extrasOf, kindOf } from "@/commerce/extras"
import type { ProductFacts } from "@/commerce/product"
import { Brand, Icon, Notice, Pending } from "@/components"
import { Buy } from "@/components/catalogue/buy"
import { Description } from "@/components/catalogue/description"
import { Gallery } from "@/components/catalogue/gallery"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { Products } from "@/components/catalogue/product-card"
import { Recent } from "@/components/catalogue/recent"
import { Counts } from "@/components/catalogue/signals"
import { isColour, Swatch } from "@/components/catalogue/swatch"
import { Blocks, pageOf } from "@/components/content"
import { byCode, listing, specificationsOf } from "@/lib/catalogue"
import type { Product } from "@/lib/medusa"
import { Reviews } from "@/components/reviews"
import { Picture } from "@/media/picture"
import { Breadcrumbs } from "@/seo/structured"
import { clip, plain } from "@/seo/words"
import { Spots } from "./live"
import { Mark, markFor, markIn, type MarkName } from "./marks"
import { askedIn, openingOf, pointsOf, repeats } from "@/commerce/points"
import type { AtlasSettings } from "./settings"
import { Confidence, Pays, Seller, Sending, Wholesale } from "./sides"
import { atlasText } from "./text"
import { shortOf, toldBy } from "./told"

const GLANCE = 4, /** More choices than this stand in a box that scrolls, so that the button stays near the price. */ MANY = 16, BRIEF = 18, NEED = 3, ROW = 12, /** So few more rows stand with the first ones, not behind "See all". */ SPARE = 2, SHORT = 190, /** Fewer of the shop's other products don't make a row. */ OTHERS = 4, /** Questions of the shop's own help page that open right here. */ ASKED = 6, /** With fewer facts, the product's number joins them. */ BARE = 4
/** The shop's own pages that belong under "Delivery and returns", when it has them. */
const POLICIES = /^(delivery|shipping|returns?|refunds?|warranty|payment)(-|$)/, QUESTIONS = /^(faq|questions|help)(-|$)/

/** The product page: pictures, the deal and the shop side by side, then everything there is to know. */
export function AtlasProduct({ facts: x, settings }: { facts: ProductFacts; settings: AtlasSettings }) {
  const { w, price, stock, specs, files, videos, pictures: shown, title } = x, { shop, country, lang, t, path } = w, words = atlasText(lang)
  const extra = extrasOf(x.product, country, lang), found = pointsOf(x.description)
  // The product's own points come first. The first list in its text stands in for them.
  const points = extra.features.length ? extra.features : found.points, rest = extra.features.length && !repeats(extra.features, found.points) ? (x.description ?? "") : found.rest
  const codes = new Map(specificationsOf(x.product).map((s) => [s.name, s.code])), mark = (name: string) => markFor(name, codes.get(name))
  const kind = kindOf(x.product.variants.find((v) => v.id === x.variant), lang)
  const all = keyFacts(x, extra, words, specs.length ? [] : toldBy(points, lang)), /** The brand alone stands under the name already. */ facts = all.length === 1 && all[0]!.value === x.brand?.name ? [] : all.length < BARE && x.code ? [...all, { name: words.sku, value: x.code }] : all, most = facts.length > settings.specs + SPARE ? settings.specs : facts.length, short = extra.summary ?? openingOf(rest, SHORT)
  // What stands above already is not said again.
  const more = plain(rest) !== short, glance = settings.glance ? glanceOf(specs.flatMap((g) => g.specs).filter((s) => s.value !== t.no), mark) : []
  // Without specifications the product's own short lines stand under the drawings.
  const brief = settings.glance && !specs.length ? shortOf(points) : []
  const drawn = glance.length === GLANCE ? glance.map((s) => ({ words: glanceWords(s, lang, t.yes), mark: mark(s.name) })) : marked(brief)
  // With no drawings and no quantity prices there is room beside the shop's cards, and the description fills it.
  const beside = more && !points.length && glance.length < GLANCE && !x.steps.length
  const over = points.length > 0 || facts.length > 0 || (more && !beside) || extra.needs.length > 0, need = settings.need && over
  const policies = shop.content.pages.filter((q) => POLICIES.test(q.name)).flatMap((q) => { const page = pageOf(w, q.name); return page && !page.hidden ? [{ ...page, name: q.name }] : [] })
  const general = shop.content.pages.filter((q) => QUESTIONS.test(q.name)).flatMap((q) => { const page = pageOf(w, q.name); return page && !page.hidden ? [{ ...page, name: q.name }] : [] })
  const asked = extra.questions.length + general.length > 0
  const spots = [over && { id: "overview", name: words.overview }, facts.length > 0 && { id: "specs", name: t.specs }, (x.rating || x.review) && { id: "reviews", name: x.rating ? `${words.reviews} (${x.rating.count})` : words.reviews }, files.length + videos.length > 0 && { id: "files", name: files.length ? t.files : t.videos }, policies.length > 0 && { id: "policies", name: words.delivery }, asked && { id: "faq", name: words.faq }].filter((s) => !!s)
  const links = (list: typeof files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const table = (list: typeof facts) => <table><tbody>{list.map((s, i) => <Fact key={i} {...s} all={t.seeAll} />)}</tbody></table>

  return <>
    <Breadcrumbs where={w} items={[...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: title.split(" – ")[0]!, tail: `/products/${encodeURIComponent(x.handle)}` }]} />
    <article className="product">
      <div className="stand">
        <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: words.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
          slides={shown.length ? shown.map((s, i) => <Picture key={s.src} picture={s} alt={s.alt ?? (i ? `${title}, ${t.picture.toLowerCase()} ${i + 1}` : title)} sizes="(min-width: 1200px) 30rem, (min-width: 700px) 45vw, 100vw" priority={i === 0} />) : [<span key="none" className="nopic"><Mark name="box" />{words.noPicture}</span>]}
          thumbs={shown.map((s) => <Picture key={s.src} picture={s} alt="" sizes="5rem" />)}
          large={shown.map((s) => s.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? s.src)} />
        {price?.percent && <span className="off" aria-hidden>−{price.percent}%</span>}
        {shop.brand.logoUrl && <span className="signed" aria-hidden><Brand shop={shop} href={path} /></span>}
        {drawn.length > 0 && <ul className="glance">{drawn.map((s) => <li key={s.words}><span className="dot"><Mark name={s.mark} /></span>{s.words}</li>)}</ul>}
      </div>

      <div className="deal">
        <Notice t={t} code={x.error} />
        <h1>{title}</h1>
        <div className="line">
          {x.code && <span>{words.sku}: {x.code}</span>}
          {x.brand && <span>{t.brand}: {x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : <strong>{x.brand.name}</strong>}</span>}
          {x.rating && <a className="rated" href="#reviews"><Mark name="star" />{x.rating.average.toLocaleString(lang, { maximumFractionDigits: 1 })} <span className="unseen">{t.outOf5}, </span>({x.rating.count} {x.rating.count === 1 ? t.reviewOne : t.reviewMany})</a>}
        </div>
        <div className="pills">{stock && <p className={`pill stock ${stock.yes ? "yes" : "no"}`}><Mark name={stock.yes ? "check" : "box"} />{!stock.yes ? t.outOfStock : stock.left ? `${t.onlyLeft} ${stock.left}` : t.inStock}</p>}
          <Counts w={w} product={x.id} brief icons={{ sold: <Mark name="flame" />, viewing: <Icon name="eye" /> }} /></div>
        <div className="big">
          {!price ? <p>{t.noPrice}</p> : <p className="cost">{price.was && <s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s>}<span className="price">{price.now}</span>{kind.unit && <span className="unit">/ {kind.unit}</span>}{price.percent && <span className="saved">{words.save} {price.percent}%</span>}</p>}
          {kind.saleEnds && <p className="ends">{words.offerEnds} <time dateTime={kind.saleEnds.toISOString()}>{kind.saleEnds.toLocaleDateString(lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time></p>}
          {price?.everybody && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {price.everybody}. {t.yourPriceMore}</span></p>}
          {price?.pack && <p>{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
          {price?.unit && <p className="soft">{price.unit}</p>}
          {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        </div>
        {short && <p className="brief">{short}</p>}
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices" data-many={g.values.length > MANY ? "" : undefined}>{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        <Heed notices={x.notices} title={t.heed} />
        <Buy key={x.variant} words={{ bulk: words.bulkTable, ...(price?.pack ? x.stepWords : { pieces: t.quantity, priceEach: words.eachPrice }), saving: words.saving }} steps={x.steps.map((s) => (s.to === null ? { ...s, pieces: `${s.from}+` } : s))}
          form={x.buy && { ...x.buy, words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } }}
          bar={price && { title, price: price.now, picture: shown[0] }}
          keep={<Keep small shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} />}
          under={<Keep shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} />} />
        {x.several.length > 0 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={x.add}><input type="hidden" name="handle" value={x.handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{x.several.map((k) => <tr key={k.id}><td>{k.title}</td><td>{k.price}</td>
              <td><input type="number" name={`q.${k.id}`} aria-label={`${t.quantity}, ${k.title}`} min={0} max={k.max} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        <WhenBack facts={x} />
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        {!x.buy && x.ask && <p className="go"><a className="button" href={x.ask} rel="nofollow noopener" target="_blank"><Mark name="whatsapp" />{t.askWhatsApp}</a></p>}
        <Wholesale w={w} variant={x.variant} />
      </div>

      <div className="terms">
        <Seller w={w} seller={stock?.yes ? stock.seller : undefined} page={stock?.sellerPage} />
        {x.buy && <Suspense><Sending w={w} region={x.region} company={x.company} collect={x.collect} seller={stock?.seller} more={policies[0] && `${path}/pages/${policies[0].name}`} /></Suspense>}
        <Confidence w={w} ask={x.ask} policies={policies} />
        <Pays w={w} />
      </div>
      {beside && <section className="atlas-card beside-terms" id="description"><h2>{t.description}</h2><Description source={rest} more={t.readAll} /></section>}
    </article>

    {spots.length > 1 && <Spots label={t.onThisPage} spots={spots} />}
    {over && <div className="overview" id="overview">
      {points.length > 0 && <section className="atlas-card"><h2>{words.features}</h2><ul className="ticks full">{points.map((q, i) => <li key={i}><Mark name="check" />{q}</li>)}</ul></section>}
      {facts.length > 0 && <section className="atlas-card facts" id={facts.length > most ? undefined : "specs"}><h2>{words.keySpecs}</h2>{table(facts.slice(0, most))}{facts.length > most && <p><a className="more" href="#specs">{t.seeAll}<Icon name="next" /></a></p>}</section>}
      {!points.length && more && !beside && <section className="atlas-card wide" id="description"><h2>{t.description}</h2><Description source={rest} more={t.readAll} /></section>}
      {need && <Suspense fallback={<section className="atlas-card need"><h2>{words.need}</h2><p className="wait">&nbsp;</p></section>}><Need facts={x} codes={extra.needs} /></Suspense>}
    </div>}
    {more && points.length > 0 && <section className="atlas-card" id="description"><h2>{t.description}</h2><Description source={rest} more={t.readAll} /></section>}
    {facts.length > most && <section className="atlas-card facts" id="specs"><h2>{t.specs}</h2><div className="groups">{(specs.length > 1 ? specs : halves(facts)).map((g) => <div key={g.specs[0]?.name}>{g.group && <h3>{g.group}</h3>}{table(g.specs)}</div>)}</div></section>}
    {files.length + videos.length > 0 && <section className="atlas-card" id="files"><h2>{files.length ? t.files : t.videos}</h2>{links([...files, ...videos])}</section>}
    <Reviews w={w} product={x.id} write={x.review ?? `${x.here}/review`} />
    {policies.length > 0 && <section className="atlas-card" id="policies"><h2>{words.delivery}</h2><ul className="policies">{policies.map((q) => <li key={q.name} lang={q.foreign}><h3><Link href={`${path}/pages/${q.name}`} prefetch={false}>{q.title}</Link></h3><p>{q.description ?? clip(q.opening, SHORT)}</p></li>)}</ul></section>}
    {asked && <section className="atlas-card asked" id="faq"><h2>{words.questions}</h2>{extra.questions.map((q) => <details key={q.question}><summary>{q.question}<Icon name="next" /></summary><p>{q.answer}</p></details>)}
      {general.map((q) => { const list = askedIn(q.body).slice(0, ASKED); return <div key={q.name} lang={q.foreign}>{list.map((a) => <details key={a.question}><summary>{a.question}<Icon name="next" /></summary><Blocks w={w} blocks={a.answer} /></details>)}
        <p><Link className="more" href={`${path}/pages/${q.name}`} prefetch={false}>{q.title}<Mark name="arrow" /></Link></p></div> })}</section>}
    <Suspense><Alike facts={x} codes={extra.needs} need={need} /></Suspense>
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

/** A long list without groups stands in two columns. */
const halves = (all: { name: string; value: string }[]) => { const half = Math.ceil(all.length / 2); return [all.slice(0, half), all.slice(half)].map((specs, i) => ({ group: "", key: i, specs })) }
/** Brand, model and kind first, then what the product's record lists. Nothing twice. */
function keyFacts(x: ProductFacts, extra: ReturnType<typeof extrasOf>, words: ReturnType<typeof atlasText>, told: { name: string; value: string }[]) {
  // Who gives a warranty belongs to how long it is.
  const named = (code: string) => specificationsOf(x.product).find((s) => s.code === code)?.name, giver = named("warranty_by"), term = named("warranty"), lines = x.specs.flatMap((g) => g.specs), by = giver && term && lines.find((s) => s.name === giver)?.value
  const listed = [...(by ? lines.flatMap((s) => (s.name === giver ? [] : [s.name === term ? { ...s, value: `${s.value} (${by})` } : s])) : lines), ...told], has = (name: string) => listed.some((s) => s.name.toLowerCase() === name.toLowerCase())
  const own = [{ name: x.w.t.brand, value: x.brand?.name }, { name: words.model, value: extra.model }].flatMap((s) => (s.value && !has(s.name) ? [{ name: s.name, value: s.value }] : []))
  const uses = extra.applications.length > 0 && !has(words.suits) ? [{ name: words.suits, value: extra.applications.join(", ") }] : []
  const first = [/^(brand|marque)$/i, /^(model|mod.le)$/i, /^type$/i], all = [...own, ...listed, ...uses]
  const rank = (name: string) => { const i = first.findIndex((r) => r.test(name)); return i < 0 ? first.length : i }
  return all.sort((a, b) => rank(a.name) - rank(b.name))
}
/** "Quick-On Connection" and "2 Years Warranty" read as people say them, so "Connection Type" loses its last word. A figure of anything else follows its name: "Battery 5000 mAh". */
const glanceWords = ({ name: full, value }: { name: string; value: string }, lang: string, yes: string, name = full.replace(/\s+type$/i, "")) => (value === yes ? full : lang !== "en" || (/^\d/.test(value) && !/warranty|guarantee/i.test(name)) ? `${name} ${value}` : /^material$/i.test(name) ? `Made of ${value}` : `${value} ${name}`)
/** Four specifications short enough for a drawing, each with a drawing of its own where there are enough. "Size: One" tells nobody anything. */
function glanceOf(all: { name: string; value: string }[], markOf: (name: string) => string) {
  const short = all.filter((s) => s.value.length <= BRIEF && s.name.length <= BRIEF && !/^(brand|marque|model|mod.le|sku|type)$/i.test(s.name) && !(/^(size|taille)$/i.test(s.name) && /^(one|one size|taille unique)$/i.test(s.value))), seen = new Set<string>()
  const own = short.filter((s) => { const mark = markOf(s.name); return !seen.has(mark) && seen.add(mark) })
  return [...own, ...short.filter((s) => !own.includes(s))].slice(0, GLANCE)
}

/** A drawing for each short line: one that suits its words, and never the same twice while there are others. */
function marked(lines: string[]) {
  const spare: MarkName[] = ["proof", "sturdy", "gears", "tag"], used = new Set<MarkName>()
  return lines.map((words) => {
    const own = markIn(words), mark = own && !used.has(own) ? own : (spare.find((m) => !used.has(m)) ?? "proof")
    used.add(mark)
    return { words, mark }
  })
}

type Beside = { list: Product[]; /** Chosen for it, or of its kind. Without these the shop's other products stand there, under a title that claims no more. */ fits: boolean }
/** What people who know the product say goes with it. Until they do, others of its kind, and else the shop's newest. */
async function besides(x: ProductFacts, codes: string[]): Promise<Beside> {
  const chosen = codes.length ? await byCode(x.w.shop, x.region, codes, NEED) : []
  if (chosen.length) return { list: chosen, fits: true }
  const alike = ((await x.related?.(ROW)) ?? []).slice(0, NEED)
  return alike.length === NEED ? { list: alike, fits: true } : { list: [...alike, ...(await others(x)).filter((p) => !alike.some((a) => a.id === p.id))].slice(0, NEED), fits: false }
}
/** The newest products that can be bought here. Never a reason to lose the page. */
async function others(x: ProductFacts) {
  const found = await listing(x.w.shop, x.region, { filters: { inStock: true }, sort: "newest", limit: ROW + 1, offset: 0 }).catch(() => null)
  return found?.products.filter((p) => p.id !== x.id) ?? []
}
async function Need({ facts, codes }: { facts: ProductFacts; codes: string[] }) {
  const { list, fits } = await besides(facts, codes), words = atlasText(facts.w.lang)
  return list.length ? <section className="atlas-card need"><h2>{fits ? words.need : words.like}</h2><Products list={list} {...facts.selling} /></section> : null
}
/** The rest of its kind, so that nothing stands on the page twice. Without any, the rest of the shop, when that fills a row. */
async function Alike({ facts, codes, need }: { facts: ProductFacts; codes: string[]; need: boolean }) {
  const { w: { t }, selling } = facts, [all = [], above] = await Promise.all([facts.related?.(ROW), need ? besides(facts, codes) : null]), shown = new Set(above?.list.map((p) => p.id))
  const alike = all.filter((p) => !shown.has(p.id)), rest = alike.length ? [] : (await others(facts)).filter((p) => !shown.has(p.id)), list = alike.length ? alike : rest.length >= OTHERS ? rest : []
  return list.length ? <section className="section"><header><h2>{alike.length ? t.related : t.newest}</h2></header><Products list={list} rail {...selling} /></section> : null
}

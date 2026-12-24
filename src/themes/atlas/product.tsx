import Link from "next/link"
import { Suspense } from "react"
import { tradeForm } from "@/auth/trade-request"
import type { ProductFacts } from "@/commerce/product"
import { Icon, Notice, Pending } from "@/components"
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
import { pageOf, said } from "@/components/content"
import { Reviews, Stars } from "@/components/reviews"
import { Picture } from "@/media/picture"
import { Breadcrumbs } from "@/seo/structured"
import { clip, localWords, plain } from "@/seo/words"
import { Reach } from "./frame"
import { Spots } from "./live"
import { Mark, markFor } from "./marks"
import { pointsOf } from "./points"
import type { AtlasSettings } from "./settings"
import { atlasText } from "./text"

const GLANCE = 4, NEED = 3, ROW = 12, SHORT = 190
/** The shop's own pages that belong under "Delivery and returns", when it has them. */
const POLICIES = /^(delivery|shipping|returns?|refunds?|warranty|payment|faq|questions)(-|$)/

/** The product page: pictures, the deal and the shop side by side, then everything there is to know. */
export function AtlasProduct({ facts: x, settings }: { facts: ProductFacts; settings: AtlasSettings }) {
  const { w, price, stock, specs, files, videos, pictures: shown, title } = x, { shop, country, lang, t, path } = w, words = atlasText(lang)
  const { points, rest } = pointsOf(x.description), facts = specs.flatMap((g) => g.specs)
  const short = localWords(x.product, country, lang).short_description ?? clip(plain(rest), SHORT)
  // What stands above already is not said again.
  const more = plain(rest) !== short, over = points.length > 0 || facts.length > 0 || more || (settings.need && x.related)
  const policies = shop.content.pages.filter((q) => POLICIES.test(q.name)).flatMap((q) => { const page = pageOf(w, q.name); return page && !page.hidden ? [{ ...page, name: q.name }] : [] })
  const promises = shop.content.home.flatMap((s) => (s.kind === "promises" ? s.promises : [])).flatMap((q) => { const name = said(shop, q.title, lang); return name ? [{ ...name, to: q.to }] : [] })
  const pays = [...new Set(shop.payments.map((q) => q.label[lang]))]
  const spots = [over && { id: "overview", name: words.overview }, facts.length > 0 && { id: "specs", name: t.specs }, x.rating && { id: "reviews", name: `${t.reviews} (${x.rating.count})` }, files.length + videos.length > 0 && { id: "files", name: files.length ? t.files : t.videos }, policies.length > 0 && { id: "policies", name: words.delivery }].filter((s) => !!s)
  const links = (list: typeof files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const table = (list: typeof facts) => <table><tbody>{list.map((s, i) => <tr key={i}><th scope="row">{s.name}</th><td>{s.value}</td></tr>)}</tbody></table>

  return <>
    <Breadcrumbs where={w} items={[...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: title, tail: `/products/${encodeURIComponent(x.handle)}` }]} />
    <article className="product">
      <div className="stand">
        <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
          slides={shown.length ? shown.map((s, i) => <Picture key={s.src} picture={s} alt={s.alt ?? (i ? `${title}, ${t.picture.toLowerCase()} ${i + 1}` : title)} sizes="(min-width: 1200px) 30rem, (min-width: 700px) 45vw, 100vw" priority={i === 0} />) : [<Picture key="none" alt="" />]}
          thumbs={shown.map((s) => <Picture key={s.src} picture={s} alt="" sizes="5rem" />)}
          large={shown.map((s) => s.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? s.src)} />
        {price?.percent && <span className="off" aria-hidden>−{price.percent}%</span>}
        {settings.glance && facts.length >= GLANCE && <ul className="glance">{facts.slice(0, GLANCE).map((s, i) => <li key={i}><span className="dot"><Mark name={markFor(s.name)} /></span><span><small>{s.name}</small>{s.value}</span></li>)}</ul>}
      </div>

      <div className="deal">
        <Notice t={t} code={x.error} />
        <h1>{title}</h1>
        <div className="line">
          {x.code && <span>{words.sku}: {x.code}</span>}
          {x.brand && <span>{t.brand}: {x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : <strong>{x.brand.name}</strong>}</span>}
          <Stars shop={shop} product={x.id} t={t} lang={lang} to="#reviews" />
        </div>
        {stock && <p className={`pill stock ${stock.yes ? "yes" : "no"}`}><Mark name={stock.yes ? "check" : "box"} />{!stock.yes ? t.outOfStock : stock.left ? `${t.onlyLeft} ${stock.left}` : t.inStock}</p>}
        <Counts w={w} product={x.id} />
        <div className="big">
          {!price ? <p>{t.noPrice}</p> : <p className="cost">{price.was && <s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s>}<span className="price">{price.now}</span>{price.percent && <span className="saved">{words.save} {price.percent}%</span>}</p>}
          {price?.everybody && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {price.everybody}. {t.yourPriceMore}</span></p>}
          {price?.pack && <p>{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
          {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        </div>
        {short && <p className="brief">{short}</p>}
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        <Buy key={x.variant} words={{ bulk: t.bulk, pieces: t.quantity, priceEach: t.priceEach, saving: words.saving }} steps={x.steps}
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
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        {tradeForm(w) && <aside className="trade"><Mark name="building" /><div><strong>{words.tradeTitle}</strong><p>{t.tradeWhy}</p></div><Link className="button quiet" href={`${path}/account/trade`} prefetch={false}>{t.tradeGo}</Link></aside>}
      </div>

      <div className="terms">
        <section className="atlas-side" aria-labelledby="who">
          <h2 id="who"><Mark name="building" />{stock?.yes && stock.seller ? `${t.soldBy} ${stock.seller}` : shop.name}</h2>
          {shop.brand.tagline[lang] && <p className="soft">{shop.brand.tagline[lang]}</p>}
          <Customers w={w} />
          <Reach w={w} />
          {x.ask && <p><a className="more" href={x.ask} rel="nofollow noopener" target="_blank">{t.askWhatsApp}<Icon name="next" /></a></p>}
        </section>
        {x.buy && <Suspense><Sending w={w} region={x.region} /></Suspense>}
        <Nearby w={w} buy={!!x.buy} />
        {(promises.length > 0 || policies.length > 0) && <section className="atlas-side" aria-labelledby="know">
          <h2 id="know"><Mark name="shield" />{words.confidence}</h2>
          <ul className="ticks">{promises.map((q, i) => <li key={i} lang={q.lang === lang ? undefined : q.lang}><Mark name="check" />{q.words}</li>)}</ul>
          {policies.map((q) => <p key={q.name}><Link className="more" href={`${path}/pages/${q.name}`} lang={q.foreign} prefetch={false}>{q.title}<Icon name="next" /></Link></p>)}
        </section>}
        {pays.length > 0 && <section className="atlas-side pays" aria-labelledby="pays"><h2 id="pays">{words.payments}</h2><ul>{pays.map((q) => <li key={q}>{q}</li>)}</ul></section>}
      </div>
    </article>

    {spots.length > 1 && <Spots label={t.onThisPage} spots={spots} />}
    {over && <div className="overview" id="overview">
      {points.length > 0 && <section className="atlas-card"><h2>{words.features}</h2><ul className="ticks full">{points.map((q, i) => <li key={i}><Mark name="check" />{q}</li>)}</ul></section>}
      {facts.length > 0 && <section className="atlas-card facts" id={facts.length > settings.specs ? undefined : "specs"}><h2>{t.specs}</h2>{table(facts.slice(0, settings.specs))}{facts.length > settings.specs && <p><a className="more" href="#specs">{t.seeAll}<Icon name="next" /></a></p>}</section>}
      {!points.length && more && <section className="atlas-card wide" id="description"><h2>{t.description}</h2><Description source={rest} more={t.readAll} /></section>}
      {settings.need && x.related && <Suspense fallback={<section className="atlas-card need"><h2>{words.need}</h2><p className="wait">&nbsp;</p></section>}><Need facts={x} title={words.need} /></Suspense>}
    </div>}
    {more && points.length > 0 && <section className="atlas-card" id="description"><h2>{t.description}</h2><Description source={rest} more={t.readAll} /></section>}
    {facts.length > settings.specs && <section className="atlas-card facts" id="specs"><h2>{t.specs}</h2><div className="groups">{specs.map((g) => <div key={g.group}>{g.group && <h3>{g.group}</h3>}{table(g.specs)}</div>)}</div></section>}
    {files.length + videos.length > 0 && <section className="atlas-card" id="files"><h2>{files.length ? t.files : t.videos}</h2>{links([...files, ...videos])}</section>}
    <Reviews w={w} product={x.id} write={x.review ?? `${x.here}/review`} />
    {policies.length > 0 && <section className="atlas-card" id="policies"><h2>{words.delivery}</h2><ul className="policies">{policies.map((q) => <li key={q.name} lang={q.foreign}><h3><Link href={`${path}/pages/${q.name}`} prefetch={false}>{q.title}</Link></h3><p>{q.description ?? clip(q.opening, SHORT)}</p></li>)}</ul></section>}
    {x.related && <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}><Alike facts={x} from={settings.need ? NEED : 0} /></Suspense>}
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

async function Need({ facts, title }: { facts: ProductFacts; title: string }) {
  const list = (await facts.related?.(ROW))?.slice(0, NEED)
  return list?.length ? <section className="atlas-card need"><h2>{title}</h2><Products list={list} {...facts.selling} /></section> : null
}
/** The rest of its kind, so that nothing stands on the page twice. */
async function Alike({ facts, from }: { facts: ProductFacts; from: number }) {
  const list = (await facts.related?.(ROW))?.slice(from)
  return list?.length ? <section className="section"><header><h2>{facts.w.t.related}</h2></header><Products list={list} rail {...facts.selling} /></section> : null
}

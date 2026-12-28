import { WhenBack } from "@/components/wanted"
import { Fact } from "@/components/catalogue/fact"
import { Heed } from "@/components/catalogue/heed"
import Link from "next/link"
import { Fragment, Suspense } from "react"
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
import { Products, WaitingRail } from "@/components/catalogue/product-card"
import { Recent } from "@/components/catalogue/recent"
import { Counts, Customers, Nearby } from "@/components/catalogue/signals"
import { isColour, Swatch } from "@/components/catalogue/swatch"
import { PageLinks } from "@/components/page-links"
import { Stars } from "@/components/reviews"
import { SoldBy } from "@/components/sold-by"
import { placeOf } from "@/lib/signals"
import { authorsOf, byCode } from "@/lib/catalogue"
import { Picture } from "@/media/picture"
import { Breadcrumbs } from "@/seo/structured"
import { DeliveryFold } from "./delivery"
import { Feedback } from "./feedback"
import { authorLink, Maker, onePerson } from "./maker"
import type { FolioSettings } from "./settings"
import { folioText } from "./text"

/** As many as slide past in a row, and as many as people name to go with it. */
const ROW = 12, NEEDS = 6

/**
 * The cover on the left, which stays in sight, and one column of words: the name, who made it, the price and the
 * button, then everything else folded under a few headings, and what else there is by the same hand.
 */
export function FolioProduct({ facts: x, settings }: { facts: ProductFacts; settings: FolioSettings }) {
  const { w, price, stock, pictures: shown, title } = x, { shop, country, lang, t, path } = w, words = folioText(lang)
  const extra = extrasOf(x.product, country, lang), kind = kindOf(x.product.variants.find((v) => v.id === x.variant), lang), author = authorsOf(x.product)
  const facts = known(x, extra, words)
  const links = (list: typeof x.files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const nearby = Nearby({ w, buy: !!x.buy && !x.collect })
  const parts = [
    x.description && { id: "description", title: t.description, inside: <Description source={x.description} /> },
    facts.length > 0 && { id: "specs", title: words.more, inside: facts.map((g) => <table key={g.group}>{g.group && <caption>{g.group}</caption>}
      <tbody>{g.specs.map((s, i) => <Fact key={i} {...s} all={t.seeAll} />)}</tbody></table>) },
    x.files.length > 0 && { id: "files", title: t.files, inside: links(x.files) },
    x.videos.length > 0 && { id: "videos", title: t.videos, inside: links(x.videos) },
    extra.questions.length > 0 && { id: "questions", title: words.questions, inside: <dl className="asked">{extra.questions.map((q) => <div key={q.question}><dt>{q.question}</dt><dd>{q.answer}</dd></div>)}</dl> },
  ].filter((part) => !!part)
  const by = author ? author.names.map((name, i) => <Fragment key={name}>{onePerson(name) ? <Link href={authorLink(path, author.field, name)} rel="nofollow" prefetch={false}>{name}</Link> : name}{i < author.names.length - 1 && ", "}</Fragment>)
    : x.brand && (x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : x.brand.name)
  return <>
    <Breadcrumbs where={w} items={[...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: title, tail: `/products/${encodeURIComponent(x.handle)}` }]} />
    <article className="product">
      <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
        slides={shown.length ? shown.map((one, i) => <Picture key={one.src} picture={one} alt={one.alt ?? (i ? `${title}, ${t.picture.toLowerCase()} ${i + 1}` : title)} sizes="(min-width: 900px) 40rem, 100vw" priority={i === 0} />) : [<Plain key="none" title={title} by={author?.names.join(", ") ?? x.brand?.name} />]}
        thumbs={shown.map((one) => <Picture key={one.src} picture={one} alt="" sizes="4.5rem" />)}
        large={shown.map((one) => one.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? one.src)} />
      <div className="told">
        <Notice t={t} code={x.error} />
        <h1>{title}</h1>
        <div className="who">{by && <p className="maker">{by}</p>}<Stars shop={shop} product={x.id} t={t} lang={lang} to="#reviews" /></div>
        <div className="big">
          {!price ? <p>{t.noPrice}</p> : <>{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}<span className="price">{price.now}</span>{kind.unit && <span className="soft"> / {kind.unit}</span>}{price.percent && <> <span className="off">−{price.percent}%</span></>}</>}
          {kind.saleEnds && <p className="soft">{words.offerEnds} <time dateTime={kind.saleEnds.toISOString()}>{kind.saleEnds.toLocaleDateString(lang, { day: "numeric", month: "long", timeZone: "UTC" })}</time></p>}
          {price?.everybody && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {price.everybody}. {t.yourPriceMore}</span></p>}
          {price?.pack && <p>{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
          {price?.unit && <p className="soft">{price.unit}</p>}
          {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        </div>
        {extra.summary && <p className="brief">{extra.summary}</p>}
        {extra.features.length > 0 && <ul className="points" aria-label={words.points}>{extra.features.map((q) => <li key={q}>{q}</li>)}</ul>}
        {stock && <p className={`stock ${stock.yes ? "yes" : "no"}`}>{!stock.yes ? t.outOfStock : stock.left !== undefined ? `${t.onlyLeft} ${stock.left}` : t.inStock}{stock.seller && <span> · <SoldBy w={w} seller={stock.seller} page={stock.sellerPage} /></span>}</p>}
        <Counts w={w} product={x.id} />
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        <Heed notices={x.notices} title={t.heed} />
        <Buy key={x.variant} steps={x.steps} form={x.buy && { ...x.buy, words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } }}
          bar={price && { title, price: price.now, picture: shown[0] }}
          keep={<Keep small shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} />}
          under={<Keep shop={shop.id} path={path} id={x.id} name={title} words={keepWords(t)} />} words={{ bulk: t.bulk, ...x.stepWords }} />
        <AskPrice w={w} variant={x.variant} />
        {x.several.length > 0 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={x.add}><input type="hidden" name="handle" value={x.handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{x.several.map((k) => <tr key={k.id}><td>{k.title}</td><td>{k.price}</td>
              <td><input type="number" name={`q.${k.id}`} aria-label={`${t.quantity}, ${k.title}`} min={0} max={k.max} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        <WhenBack facts={x} />
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        {(x.ask || settings.share) && <div className="talk">
          {x.ask && <p className="ask"><a className="button quiet" href={x.ask} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
          {settings.share && <Share title={title} url={`${w.url}/products/${encodeURIComponent(x.handle)}`} words={words} />}
        </div>}
        <div className="folds">
          {x.canBuy && stock && price && <DeliveryFold facts={x} seller={stock.seller} open={settings.delivery} />}
          {parts.map((part) => <details className="facts" key={part.id} id={part.id} open={settings.open && part.id === "description"}><summary><h2>{part.title}</h2><Icon name="next" /></summary>{part.inside}</details>)}
          {nearby && <details className="facts" id="nearby"><summary><h2>{placeOf(w) ? t.visitUs : t.sameDay}</h2><Icon name="next" /></summary>{nearby}</details>}
        </div>
        <PageLinks w={w} of={["delivery", "returns"]} />
        <Customers w={w} />
      </div>
    </article>
    {(author || x.brand?.handle) && <Suspense><Maker w={w} region={x.region} author={author} brand={x.brand?.handle} product={x.id} /></Suspense>}
    <Feedback w={w} rating={x.rating} write={x.review} />
    {extra.needs.length > 0 && <Suspense><Needed facts={x} codes={extra.needs} title={words.goesWith} /></Suspense>}
    {x.related ? <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}><Alike facts={x} /></Suspense> : <NewRow w={w} but={x.id} />}
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

/** No photo yet: a drawn cover with the product's own name, so that nobody takes it for a picture that failed, or for a photo. The page says the same in words. */
const Plain = ({ title, by }: { title: string; by?: string }) => <span className="pic plain" aria-hidden><span><strong>{title}</strong>{by && <span>{by}</span>}</span></span>

/** The maker, the model and what it is for stand with the specifications. Nothing twice, and the code comes last. */
function known(x: ProductFacts, extra: ReturnType<typeof extrasOf>, words: ReturnType<typeof folioText>) {
  const has = (name: string) => x.specs.some((g) => g.specs.some((s) => s.name.toLowerCase() === name.toLowerCase()))
  const own = (name: string, value?: string) => (value && !has(name) ? [{ name, value }] : [])
  const first = [...own(x.w.t.brand, x.brand?.name), ...own(words.model, extra.model), ...own(words.suits, extra.applications.join(", "))], last = own(x.w.t.code, x.code)
  if (!x.specs.length) return first.length + last.length ? [{ group: "", specs: [...first, ...last] }] : []
  return x.specs.map((g, i, all) => ({ group: g.group, specs: [...(i === 0 ? first : []), ...g.specs, ...(i === all.length - 1 ? last : [])] }))
}

/** Plain links: nothing of these companies is loaded, and they learn nothing, until somebody presses one. */
function Share({ title, url, words }: { title: string; url: string; words: ReturnType<typeof folioText> }) {
  const to = (address: string, values: Record<string, string>) => `${address}?${new URLSearchParams(values).toString().replaceAll("+", "%20")}`
  const all = [["WhatsApp", to("https://wa.me/", { text: `${title} ${url}` })], ["Facebook", to("https://www.facebook.com/sharer/sharer.php", { u: url })], ["X", to("https://x.com/intent/post", { text: title, url })], [words.byEmail, to("mailto:", { subject: title, body: url })]] as const
  return <div className="share"><strong id="share">{words.share}:</strong><ul aria-labelledby="share">{all.map(([name, href]) => <li key={name}><a href={href} rel="nofollow noopener" target={href.startsWith("mailto") ? undefined : "_blank"}>{name}</a></li>)}</ul></div>
}

/** What people who know the product say goes with it. */
async function Needed({ facts: x, codes, title }: { facts: ProductFacts; codes: string[]; title: string }) {
  const list = await byCode(x.w.shop, x.region, codes, NEEDS).catch(() => [])
  return list.length ? <section className="section"><h2>{title}</h2><Products list={list} rail {...x.selling} /></section> : null
}
async function Alike({ facts: { related, selling, id } }: { facts: ProductFacts }) {
  const list = (await related?.(ROW)) ?? []
  return list.length ? <section className="section"><h2>{selling.w.t.related}</h2><Products list={list} rail {...selling} /></section> : <NewRow w={selling.w} but={id} />
}

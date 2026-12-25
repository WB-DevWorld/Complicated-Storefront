import { soldLine } from "@/lib/seller"
import Link from "next/link"
import { Suspense } from "react"
import type { ProductFacts } from "@/commerce/product"
import { Picture } from "@/media/picture"
import { Breadcrumbs } from "@/seo/structured"
import { Icon, Notice, Pending } from ".."
import { ShopPromises } from "../content"
import { partsOf } from "../designs"
import { pageOf, slides } from "../designs/shared"
import { PageLinks } from "../page-links"
import { Reviews, Stars } from "../reviews"
import { Buy } from "./buy"
import { Description } from "./description"
import { Fold } from "./fold"
import { Gallery } from "./gallery"
import { Keep } from "./keep"
import { keepWords } from "./keep-words"
import { NewRow } from "./new-row"
import { Products, WaitingRail } from "./product-card"
import { Recent } from "./recent"
import { Sending } from "./sending"
import { Counts, Customers, Nearby } from "./signals"
import { isColour, Swatch } from "./swatch"

/** Up to so many specifications fit under the picture (`tucked` in designs/shared.ts). */
const FEW = 8

/** The product page of every design that doesn't draw its own. */
export function ProductView({ facts: x }: { facts: ProductFacts }) {
  const { w, price, stock, specs, files, videos, pictures: shown } = x, { shop, lang, t, path } = w
  const look = pageOf(shop.brand.design), { Maker } = partsOf(shop)
  const links = (list: typeof files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const parts = [
    x.description && { id: "description", title: t.description, inside: <Description source={x.description} more={look.folded ? undefined : t.readAll} /> },
    specs.length > 0 && { id: "specs", title: t.specs, inside: specs.map((g) => <table key={g.group}>{g.group && <caption>{g.group}</caption>}
      <tbody>{g.specs.map((s, i) => <tr key={i}><th scope="row">{s.name}</th><td>{s.value}</td></tr>)}</tbody></table>) },
    files.length > 0 && { id: "files", title: t.files, inside: links(files) },
    videos.length > 0 && { id: "videos", title: t.videos, inside: links(videos) },
  ].filter((part) => !!part)
  const facts = parts.map((part) => <Fold key={part.id} shop={shop} id={part.id} title={part.title} open={part.id === "description"} close={t.close}>{part.inside}</Fold>)
  // The description, which folds when it is long, and a short table of facts. A long table keeps the width of the page.
  const tucked = look.tucked ? facts.filter((_, i) => parts[i]!.id === "description" || (parts[i]!.id === "specs" && specs.reduce((n, g) => n + g.specs.length, 0) <= FEW)) : []
  const under = facts.filter((f) => !tucked.includes(f))
  const after = <>
    <Nearby w={w} buy={!!x.buy} />
    <Customers w={w} />
    {look.promises && <ShopPromises w={w} />}
  </>
  return <>
    <Breadcrumbs where={w} items={[...x.way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: x.title, tail: `/products/${encodeURIComponent(x.handle)}` }]} />
    {look.jump && parts.length > 1 && <nav className="jump" aria-label={t.onThisPage}><ul>{parts.map((part) => <li key={part.id}><a href={`#${part.id}`}>{part.title}</a></li>)}</ul></nav>}
    <article className={tucked.length ? "product tucked" : "product"}>
      <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
        slides={shown.length ? shown.map((one, i) => <Picture key={one.src} picture={one} alt={one.alt ?? (i ? `${x.title}, ${t.picture.toLowerCase()} ${i + 1}` : x.title)} sizes="(min-width: 900px) 40rem, 100vw" priority={i === 0} />) : [<Picture key="none" alt="" />]}
        thumbs={shown.map((one) => <Picture key={one.src} picture={one} alt="" sizes="4.5rem" />)}
        large={shown.map((one) => one.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? one.src)} />
      <div>
        <Notice t={t} code={x.error} />
        {x.brand && <p className="soft maker">{x.brand.href ? <Link href={x.brand.href} prefetch={false}>{x.brand.name}</Link> : x.brand.name}</p>}
        <h1>{x.title}</h1>
        <Stars shop={shop} product={x.id} t={t} lang={lang} to="#reviews" />
        {x.code && <p className="soft code">{t.code}: {x.code}</p>}
        <div className="big">
          {!price ? <p>{t.noPrice}</p> : <>{price.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{price.was}</s> </>}<span className="price">{price.now}</span>{price.percent && <> <span className="off">−{price.percent}%</span></>}</>}
          {price?.everybody && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {price.everybody}. {t.yourPriceMore}</span></p>}
          {price?.pack && <p>{price.pack.pieces} {t.piecesInPack}, {price.pack.each} {t.forOne}</p>}
          {price?.local && <p className="soft">{t.about} {price.local.amount}. {t.rateAt} {price.local.at}. {t.yourBank}</p>}
        </div>
        {stock && <p className={`stock ${stock.yes ? "yes" : "no"}`}>{!stock.yes ? t.outOfStock : stock.left !== undefined ? `${t.onlyLeft} ${stock.left}` : t.inStock}{stock.seller && <span> · {soldLine(w, [stock.seller])}</span>}</p>}
        <Counts w={w} product={x.id} />
        {x.choices.map((g, i) => <div className="option" key={i}>
          <h2>{g.title}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        {look.folded === "panels" && facts.length > 0 && <div className="openers">{facts}</div>}
        <Buy key={x.variant} steps={x.steps} form={x.buy ? { ...x.buy, words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } } : undefined}
          bar={price && { title: x.title, price: price.now, picture: shown[0] }}
          keep={<Keep small shop={shop.id} path={path} id={x.id} name={x.title} words={keepWords(t)} />}
          words={{ bulk: t.bulk, ...x.stepWords }} />
        <Keep shop={shop.id} path={path} id={x.id} name={x.title} words={keepWords(t)} />
        {x.several.length > 0 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={x.add}><input type="hidden" name="handle" value={x.handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{x.several.map((kind) => <tr key={kind.id}><td>{kind.title}</td><td>{kind.price}</td>
              <td><input type="number" name={`q.${kind.id}`} aria-label={`${t.quantity}, ${kind.title}`} min={0} max={kind.max} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        {x.canBuy && stock && price && <Sending w={w} region={x.region} company={x.company} seller={stock.seller} />}
        {!x.canPay && <p className="panel">{t.noCheckout}</p>}
        {x.refused && <p className="panel">{x.refused}</p>}
        {x.ask && <p className="ask"><a className="button quiet" href={x.ask} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
        <PageLinks w={w} of={["delivery", "returns"]} />
        {!tucked.length && after}
        {!look.below && look.folded !== "panels" && facts}
      </div>
      {tucked.length > 0 && <><div className="told">{tucked}</div><div>{after}</div></>}
    </article>
    {look.below && under.length > 0 && <div className="under">{under}</div>}
    {Maker && x.brand?.handle && <Suspense><Maker w={w} region={x.region} handle={x.brand.handle} product={x.id} /></Suspense>}
    <Reviews w={w} product={x.id} write={`${x.here}/review`} />
    {x.related && <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}>
      <Related facts={x} />
    </Suspense>}
    {!x.related && <NewRow w={w} but={x.id} />}
    <Recent key={x.id} shop={shop.id} path={path} now={x.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

async function Related({ facts: { related, selling, id } }: { facts: ProductFacts }) {
  const { t, shop } = selling.w, list = (await related?.(slides(shop.brand.design) ? 12 : 6)) ?? []
  return list.length ? <section className="section"><h2>{t.related}</h2><Products list={list} rail {...selling} /></section> : <NewRow w={selling.w} but={id} />
}

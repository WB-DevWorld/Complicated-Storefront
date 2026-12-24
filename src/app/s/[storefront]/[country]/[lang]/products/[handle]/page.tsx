import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ownPrices } from "@/auth/trade"
import { Icon, Notice, Pending } from "@/components"
import { Buy } from "@/components/catalogue/buy"
import { choices, pick } from "@/components/catalogue/choices"
import { Description } from "@/components/catalogue/description"
import { attachments, isPackChoice, piecesIn, specifications } from "@/components/catalogue/facts"
import { Fold } from "@/components/catalogue/fold"
import { partsOf } from "@/components/designs"
import { pageOf, slides } from "@/components/designs/shared"
import { Gallery } from "@/components/catalogue/gallery"
import { Keep } from "@/components/catalogue/keep"
import { keepWords } from "@/components/catalogue/keep-words"
import { mostOf, sale, sellable } from "@/components/catalogue/offer"
import { Recent } from "@/components/catalogue/recent"
import { Sending } from "@/components/catalogue/sending"
import { isColour, Swatch } from "@/components/catalogue/swatch"
import { Products, type Selling, WaitingRail } from "@/components/catalogue/product-card"
import { PageLinks } from "@/components/page-links"
import { Reviews, Stars } from "@/components/reviews"
import { menuCategories, trail, tree } from "@/components/catalogue/tree"
import { brandHandle, brandOf, listing, type Scope } from "@/lib/catalogue"
import { isAvailable, market, type Product, product, type Region } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { countryName, localCurrency } from "@/lib/countries"
import { about, one, type Search, where } from "@/lib/page"
import { dated, ratesFor } from "@/lib/rates"
import { ratingOf } from "@/lib/reviews"
import { sellerFor, sendTo } from "@/lib/seller"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { productMeta } from "@/seo/metadata"
import { Breadcrumbs, ProductData } from "@/seo/structured"
import { productWords } from "@/seo/words"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }
const FEW = 5
/** As many kinds as one form of the basket takes. */
const KINDS = 100

async function find({ params }: Props) {
  const w = await where(params)
  const m = await market(w.shop, w.country)
  const handle = decodeURIComponent((await params).handle)
  const p = m && (await product(w.shop, m.region.id, handle))
  if (!m || !p) notFound()
  return { ...w, m, p, handle }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const w = await find(props)
  return productMeta(w, w.p)
}

export default async function ProductPage(props: Props) {
  const w = await find(props)
  const { shop, country, lang, t, path, m, handle } = w
  const p = (await ownPrices(shop, m.region, [w.p]))[0]!
  const s = await props.searchParams
  const [rates, all] = await Promise.all([ratesFor(shop), menuCategories(shop)])
  const v = pick(p.variants, one(s.v))
  const here = `${path}/products/${encodeURIComponent(handle)}`
  const currency = m.region.currency_code
  const price = v?.calculated_price?.calculated_amount
  const off = sale(v)
  const local = price === undefined ? null : about(rates, price, currency, country, lang)
  const pieces = piecesIn(v)
  // On a pack, the steps count packs.
  const steps = quantitySteps(v?.prices, currency, off ? price : undefined).map(({ from, to, amount }) => ({ from, to, pieces: to === null ? `${from} ${t.andMore}` : from === to ? `${from}` : `${from} – ${to}`, price: money(amount, currency, lang) + (pieces ? ` (${money(amount / pieces, currency, lang)} ${t.forOne})` : "") }))
  const words = productWords(p, country, lang), brand = brandOf(p), seller = sellerFor(shop, currency, p, v)
  const goes = m.canPay ? sendTo(shop, country, p) : "yes"
  // Nobody sells it here, or it may not leave the country: it is shown, and can't be ordered.
  const canBuy = m.canPay && goes === "yes"
  const specs = specifications(p), files = attachments(p, "documents"), videos = attachments(p, "videos")
  const shown = picturesOf(p, v, shop)
  const stock = v && isAvailable(v) && seller.sold
  const kinds = sellable(shop, currency, p).slice(0, KINDS)
  const left = v?.manage_inventory && !v.allow_backorder ? v.inventory_quantity ?? 0 : undefined
  // The longest way down the tree says most about the product.
  const way = (p.categories ?? []).map((c) => trail(tree(all), c.handle)).sort((a, b) => b.length - a.length)[0] ?? []
  const whatsapp = shop.brand.whatsapp && `https://wa.me/${shop.brand.whatsapp}?${new URLSearchParams({ text: `${t.askAbout} ${words.title}${v?.sku ? ` (${v.sku})` : ""} ${w.url}/products/${encodeURIComponent(handle)}` })}`
  // Others of its kind, or of its brand while it is in no category.
  const maker = brand && brandHandle(brand), near: Scope | null = way.length ? { categoryIds: [way.at(-1)!.id] } : brand ? { brands: [brand] } : null
  const look = pageOf(shop.brand.design), { Maker } = partsOf(shop)
  const links = (list: typeof files) => <ul className="files">{list.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank"><Icon name="file" />{f.title}</a></li>)}</ul>
  const parts = [
    words.description && { id: "description", title: t.description, inside: <Description source={words.description} more={look.folded ? undefined : t.readAll} /> },
    specs.length > 0 && { id: "specs", title: t.specs, inside: specs.map((g) => <table key={g.group}>{g.group && <caption>{g.group}</caption>}
      <tbody>{g.specs.map((x, i) => <tr key={i}><th scope="row">{x.name}</th><td>{x.value}</td></tr>)}</tbody></table>) },
    files.length > 0 && { id: "files", title: t.files, inside: links(files) },
    videos.length > 0 && { id: "videos", title: t.videos, inside: links(videos) },
  ].filter((x) => !!x)
  const facts = parts.map((x) => <Fold key={x.id} shop={shop} id={x.id} title={x.title} open={x.id === "description"} close={t.close}>{x.inside}</Fold>)
  return <>
    <ProductData where={w} product={w.p} canPay={canBuy} rating={ratingOf(shop, p.id)} kinds={way.map((c) => c.name)} />
    <Breadcrumbs where={w} items={[...way.map((c) => ({ name: c.name, tail: `/categories/${encodeURIComponent(c.handle)}` })), { name: words.title, tail: `/products/${encodeURIComponent(handle)}` }]} />
    {look.jump && parts.length > 1 && <nav className="jump" aria-label={t.onThisPage}><ul>{parts.map((x) => <li key={x.id}><a href={`#${x.id}`}>{x.title}</a></li>)}</ul></nav>}
    <article className="product">
      <Gallery key={shown[0]?.src} words={{ pictures: t.pictures, picture: t.picture, zoom: t.zoom, close: t.close, prev: t.prev, next: t.nextPage }}
        slides={shown.length ? shown.map((x, i) => <Picture key={x.src} picture={x} alt={x.alt ?? (i ? `${words.title}, ${t.picture.toLowerCase()} ${i + 1}` : words.title)} sizes="(min-width: 900px) 40rem, 100vw" priority={i === 0} />) : [<Picture key="none" alt="" />]}
        thumbs={shown.map((x) => <Picture key={x.src} picture={x} alt="" sizes="4.5rem" />)}
        large={shown.map((x) => x.srcSet?.split(", ").at(-1)?.split(" ")[0] ?? x.src)} />
      <div>
        <Notice t={t} code={one(s.error)} />
        {brand && <p className="soft maker">{maker ? <Link href={`${path}/brands/${maker}`} prefetch={false}>{brand}</Link> : brand}</p>}
        <h1>{words.title}</h1>
        <Stars shop={shop} product={p.id} t={t} lang={lang} to="#reviews" />
        {v?.sku && <p className="soft code">{t.code}: {v.sku}</p>}
        <div className="big">
          {price === undefined ? <p>{t.noPrice}</p> : <>{off && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{money(off.was, currency, lang)}</s> </>}<span className="price">{money(price, currency, lang)}</span>{off && off.off > 0 && <> <span className="off">−{off.off}%</span></>}</>}
          {v?.public_amount !== undefined && <p>{t.yourPrice}. <span className="soft">{t.publicPrice}: {money(v.public_amount, currency, lang)}. {t.yourPriceMore}</span></p>}
          {pieces && price !== undefined && <p>{pieces} {t.piecesInPack}, {money(price / pieces, currency, lang)} {t.forOne}</p>}
          {local && rates && <p className="soft">{t.about} {local}. {t.rateAt} {dated(rates, currency, localCurrency(country)!).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC. {t.yourBank}</p>}
        </div>
        {v && <p className={`stock ${stock ? "yes" : "no"}`}>{!stock ? t.outOfStock : left !== undefined && left <= FEW ? `${t.onlyLeft} ${left}` : t.inStock}{seller.name && <span> · {t.soldBy} {seller.name}</span>}</p>}
        {choices(p, v).map((g, i) => <div className="option" key={i}>
          <h2>{isPackChoice(g.title) ? t.packSize : g.title ?? t.choices}{g.chosen && <span>: {g.chosen}</span>}</h2>
          <ul className="choices">{g.values.map((c) => <li key={c.value + c.variant}>
            <Link href={`${here}?v=${c.variant}`} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(g.title) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
          </li>)}</ul>
        </div>)}
        {look.folded === "panels" && facts.length > 0 && <div className="openers">{facts}</div>}
        <Buy key={v?.id} steps={steps} form={v && price !== undefined && stock && canBuy ? { action: `${path}/basket/add`, variant: v.id, handle, max: mostOf(v), words: { quantity: t.quantity, add: t.add, buyNow: t.buyNow, fewer: t.fewer, more: t.more } } : undefined}
          bar={price === undefined ? undefined : { title: words.title, price: money(price, currency, lang), picture: shown[0] }}
          keep={<Keep small shop={shop.id} path={path} id={p.id} name={words.title} words={keepWords(t)} />}
          words={{ bulk: t.bulk, pieces: pieces ? t.packs : t.pieces, priceEach: pieces ? t.pricePack : t.priceEach }} />
        <Keep shop={shop.id} path={path} id={p.id} name={words.title} words={keepWords(t)} />
        {canBuy && kinds.length > 1 && <details className="panel sizes"><summary>{t.several}<Icon name="next" /></summary>
          <form method="post" action={`${path}/basket/add`}><input type="hidden" name="handle" value={handle} /><table>
            <thead><tr><th scope="col">{t.kind}</th><th scope="col">{t.priceEach}</th><th scope="col">{t.quantity}</th></tr></thead>
            <tbody>{kinds.map((x) => <tr key={x.id}><td>{x.title}</td><td>{money(x.calculated_price!.calculated_amount, currency, lang)}</td>
              <td><input type="number" name={`q.${x.id}`} aria-label={`${t.quantity}, ${x.title}`} min={0} max={mostOf(x)} inputMode="numeric" placeholder="0" /></td></tr>)}</tbody>
          </table><button>{t.addAll}</button></form></details>}
        {canBuy && stock && price !== undefined && <Sending w={w} region={m.region} company={seller.code} />}
        {!m.canPay && <p className="panel">{t.noCheckout}</p>}
        {goes !== "yes" && <p className="panel">{goes === "ask" ? t.askFirst : t.notSent} {countryName(country, lang)}.</p>}
        {whatsapp && <p className="ask"><a className="button quiet" href={whatsapp} rel="nofollow noopener" target="_blank">{t.askWhatsApp}</a></p>}
        <PageLinks w={w} of={["delivery", "returns"]} />
        {!look.below && look.folded !== "panels" && facts}
      </div>
    </article>
    {look.below && parts.length > 0 && <div className="under">{facts}</div>}
    {Maker && maker && <Suspense><Maker w={w} region={m.region} handle={maker} product={p.id} /></Suspense>}
    <Reviews w={w} product={p.id} write={`${here}/review`} />
    {near && <Suspense fallback={<section className="section"><h2>{t.related}</h2><WaitingRail /></section>}>
      <Related to={p} scope={near} region={m.region} selling={{ w, currency, rates }} />
    </Suspense>}
    <Recent key={p.id} shop={shop.id} path={path} now={p.id} title={t.recent} words={{ prev: t.prev, next: t.nextPage }} />
  </>
}

async function Related({ to, scope, region, selling }: { to: Product; scope: Scope; region: Region; selling: Selling }) {
  // Never a reason to lose the page.
  const found = await listing(selling.w.shop, region, { ...scope, filters: { inStock: true }, sort: "newest", limit: 13, offset: 0 }).catch(() => null)
  const list = found?.products.filter((p) => p.id !== to.id).slice(0, slides(selling.w.shop.brand.design) ? 12 : 6) ?? []
  return list.length ? <section className="section"><h2>{selling.w.t.related}</h2><Products list={list} rail {...selling} /></section> : null
}

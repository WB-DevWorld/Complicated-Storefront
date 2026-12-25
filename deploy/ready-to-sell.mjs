// Can a customer really buy here? The step before a shop opens for payment; docs/plan/OPENING-THE-CETECH-SHOP.md.
//   node deploy/ready-to-sell.mjs <staging|production>
// deploy/check-live.mjs asks whether the shop works, and a closed or empty shop passes it. This one asks
// whether every product can be sold and the customer is told what they must know. It only reads: no
// basket, no order. EDGE_KEY as in check-live.mjs. Staging always fails on its test notice.
import { reader } from "./check-live.mjs"
import { shopsOf } from "./render.mjs"

const PAGES = ["returns", "contact", "privacy", "delivery"], MOST = 500
const withoutScripts = (html) => html.replace(/<script[\s\S]*?<\/script>/g, "")
function data(html) {
  return [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => { try { return [JSON.parse(m[1])] } catch { return [] } })
}

/** What stops this product from being sold, in words. Nothing means ready. */
export function faults(html) {
  const about = data(html).find((d) => d["@type"] === "Product" || d["@type"] === "ProductGroup"), text = withoutScripts(html)
  // The shop leaves a product without any price out of this data.
  if (!about) return { faults: ["no price"], inStock: false }
  const offers = [about, ...(about.hasVariant ?? [])].flatMap((x) => x.offers ?? []), inStock = offers.some((o) => /InStock$/.test(o.availability ?? ""))
  return {
    inStock,
    faults: [
      offers.some((o) => !(Number(o.price) > 0)) && "a price that is not above zero",
      offers.some((o) => !o.seller?.name) && "no seller",
      !about.image?.length && "no picture",
      !about.description && "no description",
      inStock && !/<form[^>]*action="[^"]*\/basket\/add"/.test(text) && "it can't be put in the basket",
      inStock && !/class="panel sending"/.test(text) && "no delivery choices",
    ].filter(Boolean),
  }
}

/** The faults, in words. `get` is fetch, or a stand-in with the same shape.
 * @param {any} shop
 * @param {{ get?: (url: string) => Promise<Response>, key?: string, log?: (line: string) => void }} [how] */
export async function ready(shop, { get, key, log = console.log } = {}) {
  const read = reader(shop, { get, key }), failed = []
  const say = (ok, what, more = "") => { log(`${ok ? "pass" : "FAIL"}  ${what}${ok || !more ? "" : `: ${more}`}`); if (!ok) failed.push(more ? `${what}: ${more}` : what); return ok }
  const country = shop.checkoutCountries[0]
  if (!say(Boolean(country) && shop.payments.length > 0, "its record lets a country pay")) return failed
  const home = `${shop.publicOrigin}${shop.publicPath}/${country}/${shop.defaultLanguage}`

  const health = await read(`https://${shop.hosts[0]}/healthz`)
  let closed; try { closed = JSON.parse(health.body).payments } catch { /* said below */ }
  say(health.status === 200 && closed !== "closed", "payment is not closed on the server", closed ?? `${health.status}`)
  const front = await read(home), text = withoutScripts(front.body)
  if (!say(front.status === 200, "the shop's home opens", `${front.status} ${front.why ?? ""}`)) return failed
  say(!/class="shopnotice"/.test(text) || !/test shop/i.test(text), "no notice says that it is a test shop")
  const forms = (front.headers.get("content-security-policy") ?? "").match(/form-action([^;]*)/)?.[1] ?? ""
  for (const host of shop.payments.flatMap((p) => p.hosts ?? [])) say(forms.includes(host), `the browser may go to the payment page on ${host}`)
  for (const page of PAGES) { const r = await read(`${home}/pages/${page}`); say(r.status === 200, `the ${page} page is there`, `${r.status}`) }

  const found = new Set(), link = new RegExp(`href="(${shop.publicPath}/${country}/${shop.defaultLanguage}/products/[^"?#]+)"`, "g")
  for (let page = 1; found.size < MOST; page++) {
    const r = await read(`${home}/products${page > 1 ? `?page=${page}` : ""}`), before = found.size
    // After the last page there is a 404. Anything else would hide products from this check.
    if (r.status !== 200) { if (page === 1 || r.status !== 404) say(false, `page ${page} of the products opens`, `${r.status}`); break }
    for (const [, path] of withoutScripts(r.body).matchAll(link)) found.add(path)
    if (found.size === before) break
  }
  if (!say(found.size > 0, "there are products")) return failed
  let stocked = 0
  for (const path of found) {
    const r = await read(shop.publicOrigin + path), name = path.split("/").at(-1)
    if (r.status !== 200) { say(false, name, `${r.status}`); continue }
    const { faults: wrong, inStock } = faults(r.body), picture = withoutScripts(r.body).match(/<img class="pic"[^>]*\ssrc="([^"]+)"/)?.[1]
    if (picture) { const p = await read(new URL(picture.replaceAll("&amp;", "&"), home).href); if (p.status !== 200 || !/^image\//.test(p.headers.get("content-type") ?? "")) wrong.push(`its picture does not load (${p.status})`) }
    if (inStock) stocked++
    if (wrong.length) say(false, name, wrong.join(", ")); else if (!inStock) log(`note  ${name}: sold out`)
  }
  say(stocked > 0, "something is in stock")
  log(`${found.size} products read, ${stocked} in stock.`)
  return failed
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  // The first shop is the one that opens. Staging's second one only shows a design.
  const [shop] = shopsOf(process.argv[2]), failed = await ready(shop, { key: process.env.EDGE_KEY || undefined })
  console.log(failed.length ? `NOT ready to sell: ${failed.length} faults.` : "Ready to sell.")
  process.exitCode = failed.length ? 1 : 0
}

import { wordsOn } from "@/components/look"
import { appText } from "@/text/app"
import type { Storefront } from "./config"
import { languagesFor } from "./countries"
import type { Read } from "./limit"

const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** The answer to somebody who searches too much, or who comes while too many ask ("crowd", src/lib/pressure.ts), in the form the asker reads: the search box takes JSON, everybody else sees a page. */
export function busy(shop: Storefront, path: string, read: Read | "crowd", frames: string) {
  const crowd = read === "crowd", headers = { "retry-after": crowd ? "5" : "60", "cache-control": "private, no-store", "x-robots-tag": "noindex" }
  if (path.endsWith("/search/suggest")) return Response.json({ count: 0, categories: [], products: [] }, { status: crowd ? 503 : 429, headers: { ...headers, ...(crowd ? { "x-shop-closed": "busy" } : {}) } })
  const [, , , country = "", asked] = path.split("/"), lang = languagesFor(shop, country).find((l) => l === asked) ?? shop.defaultLanguage, t = appText(lang), { header, primary, accent } = shop.brand
  const title = crowd ? t.crowdTitle : t.busyTitle
  // It carries its own styles, so that it costs nothing to make.
  return new Response(`<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${safe(title)} | ${safe(shop.name)}</title>
<style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#1d2433;background:#f6f7f9}header{background:#fff;border-bottom:4px solid ${header};padding:1rem;font-weight:800;font-size:1.25rem}
main{max-width:560px;margin:1rem auto;padding:1rem}h1{font-size:1.6rem;margin:0 0 .5rem}a{display:inline-block;background:${primary};color:${wordsOn(primary)};font-weight:700;border-radius:6px;padding:.65rem 1.1rem;min-height:44px;text-decoration:none}:focus-visible{outline:3px solid ${accent};outline-offset:2px}</style></head>
<body><header>${safe(shop.name)}</header><main><h1>${safe(title)}</h1><p>${safe(crowd ? t.crowdBody : t.busyBody)}</p><a href="">${safe(t.tryAgain)}</a></main></body></html>`, {
    // 503 tells search engines to come back and not to forget the page. The Worker in front must not ask again for them, so the answer is marked as the shop's own.
    status: crowd ? 503 : 429, headers: { ...headers, ...(crowd ? { refresh: "4", "x-shop-closed": "busy", "set-cookie": `sf_${shop.id}_waited=1; Path=${shop.publicPath || "/"}; Max-Age=1800; HttpOnly; SameSite=Lax${shop.publicOrigin.startsWith("https:") ? "; Secure" : ""}` } : {}), "content-type": "text/html; charset=utf-8", "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; ${frames}` } })
}

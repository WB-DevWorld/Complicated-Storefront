import { wordsOn } from "@/components/look"
import { appText } from "@/text/app"
import type { Storefront } from "./config"
import { languagesFor } from "./countries"
import type { Read } from "./limit"

const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** The answer to somebody who searches too much, in the form the asker reads: the search box takes JSON, everybody else sees a page. */
export function busy(shop: Storefront, path: string, read: Read, frames: string) {
  const headers = { "retry-after": "60", "cache-control": "private, no-store", "x-robots-tag": "noindex" }
  if (read === "suggest") return Response.json({ count: 0, categories: [], products: [] }, { status: 429, headers })
  const [, , , country = "", asked] = path.split("/"), lang = languagesFor(shop, country).find((l) => l === asked) ?? shop.defaultLanguage, t = appText(lang), { header, primary, accent } = shop.brand
  // It carries its own styles, so that it costs nothing to make.
  return new Response(`<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${safe(t.busyTitle)} | ${safe(shop.name)}</title>
<style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#1d2433;background:#f6f7f9}header{background:#fff;border-bottom:4px solid ${header};padding:1rem;font-weight:800;font-size:1.25rem}
main{max-width:560px;margin:1rem auto;padding:1rem}h1{font-size:1.6rem;margin:0 0 .5rem}a{display:inline-block;background:${primary};color:${wordsOn(primary)};font-weight:700;border-radius:6px;padding:.65rem 1.1rem;min-height:44px;text-decoration:none}:focus-visible{outline:3px solid ${accent};outline-offset:2px}</style></head>
<body><header>${safe(shop.name)}</header><main><h1>${safe(t.busyTitle)}</h1><p>${safe(t.busyBody)}</p><a href="">${safe(t.tryAgain)}</a></main></body></html>`, {
    status: 429, headers: { ...headers, "content-type": "text/html; charset=utf-8", "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; ${frames}` } })
}

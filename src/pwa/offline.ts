import type { Language, Storefront } from "@/lib/config"
import { appText } from "@/text/app"

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** The worker puts the pages it kept in place of the comment, and their number in the attribute. */
export function offlineHtml(shop: Storefront, lang: Language) {
  const t = appText(lang)
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="${shop.brand.header}">
<title>${escape(t.offlineTitle)} | ${escape(shop.name)}</title>
<style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1d2433;background:#f6f7f9}
header{background:#fff;border-bottom:4px solid ${shop.brand.header};padding:1rem;font-weight:800;font-size:1.25rem;color:${shop.brand.primary}}
main{max-width:560px;margin:1rem auto;padding:1rem}h1{font-size:1.6rem;margin:0 0 .5rem}h2{font-size:1.1rem;margin:2rem 0 .5rem}
.again{display:inline-block;background:${shop.brand.primary};color:#fff;font-weight:700;border-radius:6px;padding:.65rem 1.1rem;min-height:44px;text-decoration:none}
:focus-visible{outline:3px solid ${shop.brand.accent};outline-offset:2px}ul{list-style:none;margin:0;padding:0;background:#fff;border-radius:8px}li a{display:block;padding:.75rem 1rem;color:inherit;border-bottom:1px solid #dfe3e9;overflow-wrap:anywhere}
section[data-kept-count="0"]{display:none}</style></head>
<body><header>${escape(shop.name)}</header><main><h1>${escape(t.offlineTitle)}</h1><p>${escape(t.offlineBody)}</p>
<a class="again" href="">${escape(t.tryAgain)}</a>
<section data-kept-count="0"><h2>${escape(t.keptList)}</h2><ul><!--kept--></ul></section></main></body></html>`
}

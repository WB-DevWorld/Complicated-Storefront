import { closedText } from "@/text/closed"
import type { Storefront } from "./config"

/**
 * What still answers in a closed shop: all that somebody needs who has paid already, with its
 * pictures. They may be on the payment page while the shop closes. robots.txt stays too, because
 * search engines take a missing one as "stay away from the whole host name".
 */
const STILL = /^\/(payment\/return|checking|order-placed|robots|(icons|media)\/.+|[a-z]{2}\/[a-z]{2}\/(waiting|help(\/(send|talk\/[^/]+(\/(write|rate))?))?|order(\/[^/]+(\/return(\/send)?|\/pay(\/(sent|longer))?)?)?))$/
/** `path` is the page's own, as resolve() gives it. */
export const stillOpen = (shop: Storefront, path: string) => STILL.test(path.slice(`/s/${shop.id}`.length))

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const HOUR = 3600
/** 503 tells search engines to come back and not to forget the pages. The header tells the Worker in front that this is the shop's answer, and not a shop that is away. */
export function closedPage(shop: Storefront, path: string) {
  const asked = path.slice(`/s/${shop.id}`.length).split("/"), lang = asked[1]?.length === 2 ? shop.languages.find((l) => l === asked[2]) ?? shop.defaultLanguage : shop.defaultLanguage
  const t = closedText(lang), { phone, email } = shop.brand
  // Cloudflare hides an address otherwise, behind a script this page refuses.
  const ways = [phone && `<a href="tel:${safe(phone.replace(/[^+\d]/g, ""))}">${safe(phone)}</a>`, email && `<!--email_off--><a href="mailto:${safe(email)}">${safe(email)}</a><!--/email_off-->`].filter(Boolean).join(" ")
  return new Response(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${safe(t.title)} | ${safe(shop.name)}</title></head><body style="font:18px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem"><main><p>${safe(shop.name)}</p><h1>${safe(t.title)}</h1><p>${safe(t.body)}</p><p>${safe(t.paid)}</p>${ways && `<p>${safe(t.ask)} ${ways}</p>`}</main></body></html>`, {
    status: 503, headers: { "content-type": "text/html; charset=utf-8", "retry-after": String(HOUR), "x-robots-tag": "noindex", "cache-control": "no-store", "x-shop-closed": "1", "referrer-policy": "strict-origin", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" },
  })
}

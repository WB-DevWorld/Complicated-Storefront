import type { CountWords } from "@/components/basket-count"
import type { Branch } from "@/components/catalogue/tree"
import { calledAtThumb, navOf } from "@/components/ways"
import { countryName, languagesFor, listOfCountries } from "@/lib/countries"
import type { place } from "@/lib/page"
import { openHoursOf, placeOf } from "@/lib/signals"

/** Pages people follow, by the name they know. Other addresses in the shop's record are for search engines only. */
const NETWORKS: Record<string, string> = { "facebook.com": "Facebook", "instagram.com": "Instagram", "threads.net": "Threads", "threads.com": "Threads", "youtube.com": "YouTube", "tiktok.com": "TikTok", "x.com": "X", "twitter.com": "X", "linkedin.com": "LinkedIn", "pinterest.com": "Pinterest" }
const networkOf = (href: string) => { const { hostname } = new URL(href); return Object.entries(NETWORKS).find(([host]) => hostname === host || hostname.endsWith(`.${host}`))?.[1] }

/**
 * Everything the header, the menus, the footer and the bar at the thumb of a country's pages can say. They are on every
 * page and the same for everybody, so nothing here knows who is signed in or what is in a basket: the counts come later,
 * from the browser. `categories` is the first level with what is below it, and may be empty.
 */
export function frameFacts(w: ReturnType<typeof place>, categories: Branch[]) {
  const { shop, country, lang, t, path } = w, { phone, whatsapp, email, tagline } = shop.brand
  return {
    w, categories,
    /** What stands in the menus: what staff arranged (`bar`, `side`, `foot`), or else the shop's categories. Draw all three. */
    nav: navOf(w, categories),
    /** What the button for the menu is called in the bar at the thumb. */
    atThumb: calledAtThumb(w, t.categories),
    /** The pages every shop has. `account` only where customers can sign in; draw it as a plain `a`, because it may go on to another site. */
    to: {
      home: path, products: `${path}/products`, categories: `${path}/categories`, brands: `${path}/brands`, quickOrder: `${path}/quick-order`,
      compare: `${path}/compare`, saved: `${path}/saved`, basket: `${path}/basket`, account: shop.signIn ? `${path}/account` : null,
    },
    toCategory: (c: Pick<Branch, "handle">) => `${path}/categories/${c.handle}`,
    /** For `<BasketCount>`, `<BasketTotal>` and `<KeptCount>`: where the browser asks, and how a screen reader hears the number. */
    counted: { url: `${path}/basket/count`, words: [t.countOne, t.countMany] as CountWords },
    /** Where this is, the way to the list of countries, and this country's other languages, each in its own words. */
    country: {
      name: countryName(country, lang), change: listOfCountries(shop),
      languages: languagesFor(shop, country).filter((l) => l !== lang).map((l) => ({ code: l, name: new Intl.DisplayNames([l], { type: "language" }).of(l) ?? l, href: `${shop.publicPath}/${country}/${l}` })),
    },
    /** The ways to reach the shop, or null when it gave none. Print the email address only with `<Email>`. */
    contact: phone || whatsapp || email ? { phone: phone ? { text: phone, href: `tel:${phone.replace(/\s/g, "")}` } : null, whatsapp: whatsapp ? { number: whatsapp, href: `https://wa.me/${whatsapp}` } : null, email: email ?? null } : null,
    /** The shop's own pages elsewhere, in the order of its record. Link to them with `rel="noopener"`. */
    follow: (shop.brand.sameAs ?? []).flatMap((href) => { const name = networkOf(href); return name ? [{ name, href }] : [] }),
    /** What the shop says about itself in a line, only in the page's language. */
    tagline: tagline[lang],
    /** The shop's address and opening hours, or null; with the names of the days in full, or `short`. */
    visit: (days?: "long" | "short") => placeOf(w, days),
    /** For `<OpenNow>`, which asks the browser's clock. */
    openHours: openHoursOf(w),
  }
}
export type FrameFacts = ReturnType<typeof frameFacts>

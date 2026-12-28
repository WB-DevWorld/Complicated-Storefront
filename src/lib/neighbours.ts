import { live, publicBase, type Storefront, storefronts } from "./config"
import { countryOpen, isCountry, languagesFor } from "./countries"
import type { place } from "./page"

type Where = ReturnType<typeof place>
/** The other shops this one may name: they chose to be found, are open, and serve the visitor's country. A shop that shows none has none. */
export function neighbours({ shop, country, lang }: Pick<Where, "shop" | "country" | "lang">, among?: Storefront[]) {
  if (!shop.access?.showsOthers) return []
  return (among ?? storefronts()).filter((s) => s.id !== shop.id && s.access?.found && !s.preview && !s.closed && countryOpen(s, country)).map((s) => {
    const languages = languagesFor(s, country), language = languages.find((l) => l === lang) ?? languages[0]!
    const path = `/${country}/${language}`
    return {
      id: s.id, shop: s, name: s.name, /** As people see it in the browser, because names can be alike. */ address: new URL(s.publicOrigin).host + s.publicPath, language, tagline: s.brand.tagline[language], url: publicBase(s) + path,
      /** The way in with the sign-in the customer has already. Only between two shops that both take part. */
      signedIn: shop.signIn && s.signIn && shop.access?.sharedSignIn && s.access?.sharedSignIn
        ? `${publicBase(s)}/account/sign-in?${new URLSearchParams({ returnTo: `${s.publicPath}${path}/account` })}` : undefined,
    }
  }).sort((a, b) => a.name.localeCompare(b.name))
}
/** Those of them that the dashboard names, on a server that loads one shop at a time. Its rules say who wants to be found, so nobody loads a shop only to learn that. */
const named = ({ shop, country }: Pick<Where, "shop" | "country">) => live.each!.known().filter((s) => s.id !== shop.id && s.found && !s.closed && isCountry(country) && !s.excluded?.includes(country)).map((s) => s.id)
/** Whether there is any, for the link to the page that shows them. */
export const hasNeighbours = (w: Pick<Where, "shop" | "country" | "lang">) => Boolean(w.shop.access?.showsOthers) && ((live.each !== undefined && named(w).length > 0) || neighbours(w).length > 0)
/** All of them for that page. One that can't be loaded now is left out. */
export async function allNeighbours(w: Pick<Where, "shop" | "country" | "lang">) {
  if (!live.each || !w.shop.access?.showsOthers) return neighbours(w)
  const loaded = (await Promise.all(named(w).map((id) => live.each!.load(id).catch(() => undefined)))).flatMap((s) => s ?? [])
  return neighbours(w, [...new Map([...storefronts(), ...loaded].map((s) => [s.id, s])).values()])
}

import { publicBase, type Storefront, storefronts } from "./config"
import { countryOpen, languagesFor } from "./countries"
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
